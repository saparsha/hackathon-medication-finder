import { Bundle, BundleLegality, FlightQuote, NormalizedDrug, PriceRow } from "../types";
import { countryLegalMap } from "../data/legal";
import { lookupUSCashPrice } from "../data/usPrices";
import { score as banditScore, BanditContext } from "./learn/bandit";
import { getWeights } from "./learn/weights";
import { loadCorridors } from "./learn/featureStore";

export interface OptimizeInput {
  jobId: string;
  airport: string;
  normalized: NormalizedDrug;
  priceRows: PriceRow[];
  flights: FlightQuote[];
}

export interface OptimizeOutput {
  bundles: Bundle[];
}

function buildNormalizedKey(normalized: NormalizedDrug): string {
  return `${normalized.substance}|${normalized.form}|${normalized.strength}`.toLowerCase();
}

function recencyScore(timestamp: string): number {
  const ageMs = Date.now() - new Date(timestamp).getTime();
  const days = ageMs / (1000 * 60 * 60 * 24);
  if (Number.isNaN(days)) return 0.5;
  if (days <= 1) return 1;
  if (days >= 30) return 0.2;
  return 1 - days / 40;
}

export function riskPenalty(risk: BundleLegality["risk"]): number {
  switch (risk) {
    case "low":
      return 0.05;
    case "medium":
      return 0.15;
    case "high":
      return 0.4;
    default:
      return 0.2;
  }
}

export function computeTimePenalty(durationHours: number): number {
  return durationHours / 100;
}

function driftConfidence(driftScore?: number): number {
  if (driftScore === undefined) return 0.9;
  const damp = Math.min(Math.abs(driftScore) / 5, 1);
  return 1 - damp;
}

function parserConfidence(successRate?: number): number {
  if (successRate === undefined) return 0.75;
  return Math.min(Math.max(successRate, 0.1), 1);
}

function computeConfidence(row: PriceRow): number {
  const reliability = row.sourceReliabilityMean ?? 0.7;
  const drift = driftConfidence(row.driftScore);
  const parser = parserConfidence(row.parserSuccessRate);
  const recency = recencyScore(row.timestamp);
  const score = (reliability + drift + parser + recency) / 4;
  return Math.round(score * 100);
}

export function optimize(input: OptimizeInput): OptimizeOutput {
  const { jobId, airport, normalized, priceRows, flights } = input;
  if (!priceRows.length) {
    return { bundles: [] };
  }

  const key = buildNormalizedKey(normalized);
  const usBaselineRow = priceRows
    .filter((row) => row.country.toUpperCase() === "US")
    .reduce<PriceRow | null>((acc, row) => {
      if (!acc) return row;
      return row.priceUSD < acc.priceUSD ? row : acc;
    }, null);

  const usPriceEntry = usBaselineRow
    ? {
        cashPriceUSD: usBaselineRow.priceUSD,
        displayName: `US baseline (${usBaselineRow.pharmacy})`,
      }
    : lookupUSCashPrice(key);

  const baselineEntry =
    usPriceEntry ??
    (() => {
      const cheapest = priceRows.reduce<PriceRow | null>((acc, row) => {
        if (!acc) return row;
        return row.priceUSD < acc.priceUSD ? row : acc;
      }, null);
      if (!cheapest) {
        return null;
      }
      return {
        cashPriceUSD: cheapest.priceUSD,
        displayName: `Baseline (${cheapest.pharmacy})`,
      };
    })();

  if (!baselineEntry) {
    return { bundles: [] };
  }

  const weights = getWeights();
  const corridors = loadCorridors();
  const corridorEntries = corridors[key] ?? [];
  const corridorVolatilityMap = new Map(
    corridorEntries.map((entry) => [`${entry.city.toLowerCase()}|${entry.country.toLowerCase()}`, entry.volatility])
  );

  const flightByCity = new Map<string, FlightQuote>();
  for (const quote of flights) {
    const cityKey = `${quote.destinationCity.toLowerCase()}|${quote.destinationCountry.toLowerCase()}`;
    const current = flightByCity.get(cityKey);
    if (!current || quote.priceUSD < current.priceUSD) {
      flightByCity.set(cityKey, quote);
    }
  }

  const bestRowByCity = new Map<string, PriceRow>();
  for (const row of priceRows) {
    if (row.country.toUpperCase() === "US") {
      continue;
    }
    const cityKey = `${row.city.toLowerCase()}|${row.country.toLowerCase()}`;
    const existing = bestRowByCity.get(cityKey);
    if (!existing || row.priceUSD < existing.priceUSD) {
      bestRowByCity.set(cityKey, row);
    }
  }

  const bundles: Bundle[] = [];
  for (const [cityKey, row] of bestRowByCity.entries()) {
    const [city, country] = cityKey.split("|");
    const flight = flightByCity.get(cityKey);
    const needsFlight = country.toUpperCase() !== "US";
    if (needsFlight && !flight) continue;

    const legality = countryLegalMap[country.toUpperCase()] ?? {
      rxRequired: true,
      risk: "medium",
      importNote: "Unknown corridor",
      coldChain: true,
      localFees: 50,
    };

    const localFees = legality.localFees;
    const flightCost = needsFlight && flight ? flight.priceUSD : 0;
    const totalTrip = row.priceUSD + flightCost + localFees;
    const savingsUSD = baselineEntry.cashPriceUSD - totalTrip;
    const savingsPct = savingsUSD / baselineEntry.cashPriceUSD;
    const confidence = computeConfidence(row);

    const volatility = corridorVolatilityMap.get(cityKey) ?? 0.1;
    const riskCost = riskPenalty(legality.risk) * row.priceUSD;
    const timePenalty = needsFlight && flight ? computeTimePenalty(flight.durationHours) : 0;

    const context = buildBanditContext({
      airport,
      normalized,
      riskCost,
      fxVolatility: volatility,
    });

    const bandit = banditScore(normalized.class || "general", context);
    const reliabilityMean = row.sourceReliabilityMean ?? 0.6;

    const utility =
      (savingsUSD / baselineEntry.cashPriceUSD) -
      weights.risk * riskCost -
      weights.time * timePenalty -
      weights.rel * (1 - reliabilityMean) +
      bandit.value;

    bundles.push({
      id: `${jobId}-${row.domain}-${row.city}`,
      jobId,
      city: row.city,
      country: row.country,
      pharmacy: row.pharmacy,
      normalized,
      totalTripUSD: Number(totalTrip.toFixed(2)),
      pharmacyPriceUSD: Number(row.priceUSD.toFixed(2)),
      flightUSD: Number(flightCost.toFixed(2)),
      localFeesUSD: Number(localFees.toFixed(2)),
      usCashPriceUSD: baselineEntry.cashPriceUSD,
      savingsUSD: Number(savingsUSD.toFixed(2)),
      savingsPct: Number((savingsPct * 100).toFixed(2)),
      confidence,
      riskLevel: legality.risk,
      legality,
      sources: needsFlight && flight
        ? [`Apify:${row.domain}`, `Flights:${flight.source}`]
        : [`Apify:${row.domain}`],
      timestamp: new Date().toISOString(),
      priceRows: [row],
      flightQuotes: needsFlight && flight ? [flight] : [],
      banditScore: bandit.value,
      reliabilityMean,
      driftScore: row.driftScore,
      lowConfidence: row.lowConfidence,
    });
  }

  bundles.sort((a, b) => b.savingsUSD - a.savingsUSD);

  return { bundles };
}

export function buildBanditContext({
  airport,
  normalized,
  riskCost,
  fxVolatility,
}: {
  airport: string;
  normalized: NormalizedDrug;
  riskCost: number;
  fxVolatility: number;
}): BanditContext {
  return {
    airport,
    medClass: normalized.class,
    form: normalized.form,
    season: new Date().getMonth() / 12,
    weekday: new Date().getDay(),
    riskPenalty: riskCost,
    fxVolatility,
  };
}

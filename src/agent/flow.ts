import { normalizeDrug, isControlledSubstance } from "./normalize";
import { fetchCountryPrices } from "../services/apify";
import { getFlightQuotes } from "../services/flights";
import { toUSD } from "../services/currency";
import { optimize } from "./optimize";
import { publishEvent, publishStep } from "./util";
import { orchestrateStep } from "../services/stackOrchestrator";
import {
  initSentryBreadcrumb,
  captureSentryException,
  setSentryTags,
  setSentryContext,
  withSentrySpan,
} from "../services/sentry";
import { updateDrift } from "./learn/drift";
import { Bundle, FlightQuote, NormalizedDrug, PriceRow } from "../types";
import { rememberBundle, rememberJobBundles } from "./state";

interface RunFlowArgs {
  jobId: string;
  query: string;
  airport: string;
}

const PICK_COUNTRIES = ["US", "FR", "MX"];

function buildDriftKey(drug: NormalizedDrug, country: string): string {
  return `${drug.substance}|${drug.form}|${country}`.toLowerCase();
}

export async function runFlow({ jobId, query, airport }: RunFlowArgs) {
  setSentryTags({ job_id: jobId });
  setSentryContext("job", { jobId, query, airport });
  await publishStep(jobId, "start");
  try {
    const normalizedResult = await withSentrySpan("flow.normalize", "Normalize query input", async () =>
      orchestrateStep(jobId, "normalize", async () => {
        const normalized = normalizeDrug(query);
        if (isControlledSubstance(normalized.substance)) {
          throw new Error("Controlled substances are not supported.");
        }
        return normalized;
      })
    );

    if (normalizedResult.didError || !normalizedResult.value) {
      throw normalizedResult.error || new Error("Normalization failed");
    }

    const normalized = normalizedResult.value as NormalizedDrug;
    await publishStep(jobId, "normalized", normalized);

    const countriesResult = await withSentrySpan("flow.countries", "Select corridor countries", async () =>
      orchestrateStep(jobId, "countries", async () => PICK_COUNTRIES)
    );
    if (countriesResult.didError || !countriesResult.value) {
      throw countriesResult.error || new Error("Country selection failed");
    }

    const countries = countriesResult.value as string[];
    await publishStep(jobId, "countries", countries);

    const priceRows: PriceRow[] = [];

    const pricesResult = await withSentrySpan("flow.prices", "Fetch pharmacy prices", async () =>
      orchestrateStep(jobId, "prices", async () => {
        const rows = await fetchCountryPrices(jobId, normalized, countries);
        console.info("[medifly] price rows fetched", rows.length);
        for (const row of rows) {
          const fx = toUSD(row.priceLocal, row.currency);
          row.priceUSD = Number(fx.usd.toFixed(2));
          if (fx.confidence < 0.5) {
            row.lowConfidence = true;
          }

          const drift = updateDrift(buildDriftKey(normalized, row.country), row.priceUSD);
          row.driftScore = drift.zScore;
          if (drift.anomaly) {
            row.lowConfidence = true;
            initSentryBreadcrumb("price_anomaly", "Price anomaly flagged", {
              jobId,
              rowId: row.id,
              zScore: drift.zScore,
            });
            await publishEvent(jobId, "anomaly", {
              rowId: row.id,
              city: row.city,
              country: row.country,
              zScore: drift.zScore,
            });
          }

          priceRows.push(row);
          await publishEvent(jobId, "price_row", row);
          if (row.parserSwitched) {
            await publishEvent(jobId, "parser_switch", {
              domain: row.domain,
              parser: row.parser,
              city: row.city,
            });
          }
          await publishEvent(jobId, "reliability_update", {
            domain: row.domain,
            mean: row.sourceReliabilityMean,
            parser: row.parser,
          });
        }
      })
    );

    if (pricesResult.didError) {
      throw pricesResult.error || new Error("Price fetch failed");
    }
    await publishStep(jobId, "prices", { count: priceRows.length });

    const flights: FlightQuote[] = [];

    const flightsResult = await withSentrySpan("flow.flights", "Fetch supporting flight quotes", async () =>
      orchestrateStep(jobId, "flights", async () => {
        const cityTargets: { city: string; country: string }[] = [];
        const seen = new Set<string>();
        for (const row of priceRows) {
          if (row.country === "US") {
            continue; // domestic corridor does not require flight math
          }
          const key = `${row.city.toLowerCase()}|${row.country.toLowerCase()}`;
          if (!seen.has(key)) {
            seen.add(key);
            cityTargets.push({ city: row.city, country: row.country });
          }
        }
        const quotes = await getFlightQuotes(airport, cityTargets);
        console.info("[medifly] flight quotes fetched", quotes.length);
        for (const quote of quotes) {
          const fx = toUSD(quote.priceLocal, quote.currency);
          quote.priceUSD = Number(fx.usd.toFixed(2));
          quote.jobId = jobId;
          flights.push(quote);
          await publishEvent(jobId, "flight_quote", quote);
        }
      })
    );

    if (flightsResult.didError) {
      throw flightsResult.error || new Error("Flight fetch failed");
    }
    await publishStep(jobId, "flights", { count: flights.length });

    const optimizeResult = await withSentrySpan("flow.optimize", "Build recommendation bundles", async () =>
      orchestrateStep(jobId, "optimize", async () => {
        const { bundles } = optimize({ jobId, airport, normalized, priceRows, flights });
        console.info("[medifly] bundles computed", bundles.length);
        rememberJobBundles(jobId, bundles);
        for (const bundle of bundles) {
          await publishEvent(jobId, "bundle_final", bundle);
          rememberBundle(bundle);
        }
        return bundles;
      })
    );

    if (optimizeResult.didError) {
      throw optimizeResult.error || new Error("Optimization failed");
    }

    await publishStep(jobId, "optimize", { count: optimizeResult.value?.length ?? 0 });
    await publishStep(jobId, "done", { bundles: optimizeResult.value?.length ?? 0 });
  } catch (error) {
    captureSentryException(error, { jobId, query, airport });
    await publishEvent(jobId, "error", { message: (error as Error).message });
    await publishStep(jobId, "error", { message: (error as Error).message });
  }
}

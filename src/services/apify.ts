import { readFileSync } from "fs";
import { join } from "path";
import { NormalizedDrug, PriceRow } from "../types";
import { captureSentryException, initSentryBreadcrumb } from "./sentry";
import { runEnsemble, SeedRow } from "../agent/parsers/ensemble";
import { CORRIDORS, Corridor, isCorridor } from "./corridors";
import { queriesForCountry, NormDrug } from "./queryBuilder";
import { runRagForQueries } from "./rag";
import { extractPrices } from "./priceFromMarkdown";
import { toUSD } from "./currency";

const USE_LIVE_APIFY =
  process.env.USE_LIVE_APIFY === "true" && Boolean(process.env.APIFY_TOKEN);

function loadSeed(country: string): SeedRow[] {
  try {
    const file = join(process.cwd(), `src/data/seeds/prices.${country.toLowerCase()}.json`);
    const raw = readFileSync(file, "utf-8");
    return JSON.parse(raw) as SeedRow[];
  } catch {
    console.warn(`[apify] No seed file for ${country}, returning empty set.`);
    return [];
  }
}

function extractDomain(url: string | undefined): string {
  if (!url) return "unknown";
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

async function fetchLiveForCountry(
  jobId: string,
  normalized: NormalizedDrug,
  country: string
): Promise<PriceRow[]> {
  if (!isCorridor(country)) return [];

  const norm: NormDrug = {
    substance: normalized.substance,
    form: normalized.form,
    strength: normalized.strength,
  };

  const queries = queriesForCountry(norm, country);
  try {
    initSentryBreadcrumb("apify", "Calling RAG web browser", { country, queries });
    console.info(`[apify] Running RAG for ${country} with queries`, queries);
    const items = await runRagForQueries(queries);
    console.info(`[apify] RAG returned ${items.length} items for ${country}`);

    const rows: PriceRow[] = [];
    items.forEach((item, index) => {
      console.info(`[apify] Raw item ${country}#${index}`, JSON.stringify(item, null, 2));
      const content = [
        item.markdown,
        item.text,
        item.metadata?.description,
        item.searchResult?.description,
      ]
        .filter(Boolean)
        .join("\n");
      const url =
        item.url ||
        item.sourceUrl ||
        item.href ||
        item.metadata?.url ||
        item.searchResult?.url ||
        "";
      if (!content || !url) {
        console.info(
          `[apify] Skipping ${country} item ${index}: hasMarkdown=${Boolean(item.markdown)} hasText=${Boolean(
            item.text
          )} url=${url}`
        );
        return;
      }

      console.info(
        `[apify] Inspecting ${country} item ${index}: ${url} snippet="${content
          .slice(0, 200)
          .replace(/\s+/g, " " )}"`
      );

      const parsed = extractPrices(content, url, country);
      if (!parsed.length) {
        console.info(
          `[apify] No price tokens detected for ${country} in ${url}. Snippet: ${content
            .slice(0, 160)
            .replace(/\s+/g, " ")}`
        );
      }
      parsed.slice(0, 3).forEach((price, priceIdx) => {
        let localCurrency = price.currency;
        let localPrice = price.price;

        if (country === "FR" && price.currency === "USD") {
          const eurFx = toUSD(1, "EUR");
          localCurrency = "EUR";
          localPrice = Number((price.price / eurFx.rate).toFixed(2));
        }

        const fx = toUSD(localPrice, localCurrency);
        const domain = extractDomain(price.sourceUrl);
        console.info(
          `[apify] Parsed price candidate ${price.price} ${price.currency} from ${domain || "unknown"}`
        );
        rows.push({
          id: `${jobId}-rag-${country}-${index}-${priceIdx}`,
          jobId,
          country,
          city: CORRIDORS[country].city,
          pharmacy: price.pharmacy ?? domain ?? "Unknown",
          domain: domain || "unknown",
          url: price.sourceUrl,
          normalized,
          packSize: price.pack ?? "",
          priceLocal: localPrice,
          currency: localCurrency,
          priceUSD: Number(fx.usd.toFixed(2)),
          parser: "rag-extract",
          parserSuccessRate: undefined,
          parserLatencyMs: undefined,
          timestamp: new Date().toISOString(),
          lowConfidence: fx.confidence < 0.5,
          notes: price.brand ? `Detected brand: ${price.brand}` : "RAG extracted",
          sourceReliabilityMean: undefined,
          parserSwitched: false,
        });
      });
    });

    return rows;
  } catch (error) {
    captureSentryException(error, { country, queries });
    console.error("[apify] RAG fetch failed:", error);
    return [];
  }
}

export interface PriceFetchOutcome {
  rows: PriceRow[];
  parserSwitches: string[];
  reliabilityMean: number;
}

export async function fetchCountryPrices(
  jobId: string,
  normalized: NormalizedDrug,
  countries: string[]
): Promise<PriceRow[]> {
  const results: PriceRow[] = [];
  for (const country of countries) {
    if (USE_LIVE_APIFY) {
      const liveRows = await fetchLiveForCountry(jobId, normalized, country);
      if (liveRows.length) {
        results.push(...liveRows);
        continue;
      }
      console.warn(`[apify] No live results for ${country}, falling back to seeds.`);
    }

    const seeds = loadSeed(country);

    for (const seed of seeds) {
      if (!seed.normalizedKey.includes(normalized.substance.toLowerCase().split(" ")[0])) {
        continue;
      }

      const ensemble = await runEnsemble(seed.domain, { domain: seed.domain, url: seed.url, seed });
      if (!ensemble.result.success || typeof ensemble.result.priceLocal !== "number") {
        initSentryBreadcrumb("apify", "Parser cascade failed", {
          domain: seed.domain,
          url: seed.url,
        });
        continue;
      }

      const row: PriceRow = {
        id: `${jobId}-${seed.domain}-${seed.normalizedKey}`,
        jobId,
        country,
        city: seed.city,
        pharmacy: seed.pharmacy,
        domain: seed.domain,
        url: seed.url,
        normalized,
        packSize: ensemble.result.packSize ?? seed.packSize,
        priceLocal: ensemble.result.priceLocal,
        currency: ensemble.result.currency ?? seed.currency,
        priceUSD: ensemble.result.priceLocal,
        parser: ensemble.chosenParser,
        parserSuccessRate: ensemble.reliabilityMean,
        parserLatencyMs: ensemble.result.latencyMs,
        timestamp: ensemble.result.dataTimestamp ?? new Date().toISOString(),
        lowConfidence: false,
        notes: ensemble.result.notes,
        sourceReliabilityMean: ensemble.reliabilityMean,
        parserSwitched: ensemble.switchedParser,
      };

      results.push(row);
    }
  }

  return results;
}

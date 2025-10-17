import { initSentryBreadcrumb } from "../../services/sentry";
import { loadReliability, posteriorMean, recordLatency, sampleReliability, updateReliability } from "../learn/reliability";
import { cssParser } from "./cssParser";
import { jsonldParser } from "./jsonldParser";
import { llmParser } from "./llmParser";

export interface SeedRow {
  city: string;
  pharmacy: string;
  domain: string;
  url: string;
  medication: string;
  normalizedKey: string;
  packSize: string;
  priceLocal: number;
  currency: string;
  lastVerified: string;
}

export interface ParserInput {
  domain: string;
  url: string;
  seed?: SeedRow;
  html?: string;
}

export interface ParserResult {
  success: boolean;
  parser: string;
  latencyMs: number;
  priceLocal?: number;
  currency?: string;
  packSize?: string;
  dataTimestamp?: string;
  notes?: string;
  reason?: string;
}

interface ParserTelemetry {
  successEwma: number;
  latencyEwma: number;
}

type ParserName = "cssParser" | "jsonldParser" | "llmParser";

const BASE_ORDER: ParserName[] = ["cssParser", "jsonldParser", "llmParser"];

declare global {
  // eslint-disable-next-line no-var
  var __medifly_parser_stats__: Map<string, Map<ParserName, ParserTelemetry>> | undefined;
}

function getStore(): Map<string, Map<ParserName, ParserTelemetry>> {
  if (!global.__medifly_parser_stats__) {
    const map = new Map<string, Map<ParserName, ParserTelemetry>>();
    global.__medifly_parser_stats__ = map;
  }
  return global.__medifly_parser_stats__;
}

function getTelemetry(domain: string, parser: ParserName): ParserTelemetry {
  const store = getStore();
  if (!store.has(domain)) {
    store.set(domain, new Map());
  }
  const domainMap = store.get(domain)!;
  if (!domainMap.has(parser)) {
    domainMap.set(parser, { successEwma: 0.8, latencyEwma: 200 });
  }
  return domainMap.get(parser)!;
}

function updateTelemetry(domain: string, parser: ParserName, latencyMs: number, success: boolean) {
  const telemetry = getTelemetry(domain, parser);
  const smoothing = 0.25;
  telemetry.latencyEwma = telemetry.latencyEwma * (1 - smoothing) + smoothing * latencyMs;
  telemetry.successEwma = telemetry.successEwma * (1 - smoothing) + smoothing * (success ? 1 : 0);
}

export function pickOrder(domain: string): ParserName[] {
  const domainStats = getStore().get(domain);
  if (!domainStats) return [...BASE_ORDER];
  return [...BASE_ORDER].sort((a, b) => {
    const aStats = domainStats.get(a) ?? { successEwma: 0.8, latencyEwma: 200 };
    const bStats = domainStats.get(b) ?? { successEwma: 0.8, latencyEwma: 200 };
    if (Math.abs(aStats.successEwma - bStats.successEwma) > 0.05) {
      return bStats.successEwma - aStats.successEwma;
    }
    return aStats.latencyEwma - bStats.latencyEwma;
  });
}

async function runParser(name: ParserName, input: ParserInput): Promise<ParserResult> {
  switch (name) {
    case "cssParser":
      return cssParser(input);
    case "jsonldParser":
      return jsonldParser(input);
    case "llmParser":
      return llmParser(input);
    default:
      throw new Error(`Unknown parser ${name}`);
  }
}

export interface EnsembleOutcome {
  result: ParserResult;
  chain: ParserName[];
  chosenParser: ParserName;
  reliabilityMean: number;
  reliabilitySample: number;
  switchedParser: boolean;
  outcomeTag: string;
}

export async function runEnsemble(domain: string, input: ParserInput): Promise<EnsembleOutcome> {
  const order = pickOrder(domain);
  const reliability = loadReliability(domain);
  const reliabilityMean = posteriorMean(reliability);
  const reliabilitySample = sampleReliability(reliability);

  let lastResult: ParserResult | null = null;
  let usedParser: ParserName = order[0];
  let switching = false;
  let outcomeTag = "schema_break_unrecovered";

  for (const parser of order) {
    const result = await runParser(parser, input);
    updateTelemetry(domain, parser, result.latencyMs, result.success);
    recordLatency(domain, result.latencyMs, result.success);

    if (result.success) {
      usedParser = parser;
      lastResult = result;
      outcomeTag = parser === order[0] ? "price_parsed_ok" : "schema_changed_but_recovered";
      if (parser !== order[0]) {
        switching = true;
        initSentryBreadcrumb("parser", "Parser fallback engaged", {
          domain,
          primary: order[0],
          fallback: parser,
        });
      }
      break;
    }

    switching = true;
    initSentryBreadcrumb("parser", "Parser failed", { domain, parser, reason: result.reason });
  }

  if (!lastResult) {
    lastResult = {
      success: false,
      parser: usedParser,
      latencyMs: 0,
      reason: "all_parsers_failed",
    };
    outcomeTag = "schema_break_unrecovered";
    updateReliability(domain, outcomeTag);
  } else {
    updateReliability(domain, outcomeTag);
  }

  return {
    result: lastResult,
    chain: order,
    chosenParser: usedParser,
    reliabilityMean,
    reliabilitySample,
    switchedParser: switching,
    outcomeTag,
  };
}

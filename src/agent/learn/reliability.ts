import { loadSources, saveSources, SourceStats } from "./featureStore";

const POSITIVE = new Set([
  "price_parsed_ok",
  "user_confirm_price_honored",
]);
const NEGATIVE = new Set([
  "schema_break_unrecovered",
  "price_mismatch",
  "stock_out",
]);
const NEUTRAL = new Set(["schema_changed_but_recovered"]);

function getDefaultStats(): SourceStats {
  return {
    alpha: 2,
    beta: 1,
    successEwma: 0.8,
    latencyEwma: 200,
  };
}

function sampleGamma(shape: number, scale = 1): number {
  if (shape < 1) {
    const u = Math.random();
    return sampleGamma(1 + shape, scale) * Math.pow(u, 1 / shape);
  }

  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  while (true) {
    let x = 0;
    let v = 0;
    do {
      x = normalSample();
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = Math.random();
    if (u < 1 - 0.0331 * x * x * x * x) return scale * d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return scale * d * v;
  }
}

function normalSample(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function sampleBeta(alpha: number, beta: number): number {
  const x = sampleGamma(alpha, 1);
  const y = sampleGamma(beta, 1);
  return x / (x + y);
}

export interface ReliabilityRecord extends SourceStats {}

export function loadReliability(domain: string): ReliabilityRecord {
  const table = loadSources();
  return table[domain] ?? getDefaultStats();
}

export function posteriorMean(rel: ReliabilityRecord): number {
  return rel.alpha / (rel.alpha + rel.beta);
}

export function sampleReliability(rel: ReliabilityRecord): number {
  return sampleBeta(rel.alpha, rel.beta);
}

function rewrite(domain: string, mutator: (stats: ReliabilityRecord) => ReliabilityRecord) {
  const table = loadSources();
  const current = table[domain] ?? getDefaultStats();
  const updated = mutator({ ...current });
  table[domain] = updated;
  saveSources(table);
}

export function updateReliability(domain: string, outcome: string) {
  rewrite(domain, (stats) => {
    if (POSITIVE.has(outcome)) {
      stats.alpha += 1;
      stats.successEwma = stats.successEwma * 0.7 + 0.3; // nudge toward 1
    } else if (NEGATIVE.has(outcome)) {
      stats.beta += 1;
      stats.successEwma = stats.successEwma * 0.7;
    } else if (NEUTRAL.has(outcome)) {
      stats.successEwma = stats.successEwma * 0.85 + 0.15 * 0.9;
    }
    return stats;
  });
}

export function recordLatency(domain: string, latencyMs: number, success: boolean) {
  rewrite(domain, (stats) => {
    const smoothing = 0.2;
    stats.latencyEwma = stats.latencyEwma * (1 - smoothing) + smoothing * latencyMs;
    if (success) {
      stats.successEwma = stats.successEwma * (1 - smoothing) + smoothing * 1;
    }
    return stats;
  });
}

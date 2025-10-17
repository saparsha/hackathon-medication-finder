import { loadBanditState, saveBanditState } from "./featureStore";
import { Matrix, Vector, addMatrices, addVectors, invertMatrix, matrixVectorMultiply, outerProduct } from "../../lib/math";

const DIMENSION = 8;
const EXPLORATION_ALPHA = 0.75;

type ModelCache = {
  A: Matrix;
  b: Vector;
  AInv?: Matrix;
  lastKey: string;
};

declare global {
  // eslint-disable-next-line no-var
  var __medifly_bandit_cache__: Record<string, ModelCache> | undefined;
}

function getCache(): Record<string, ModelCache> {
  if (!global.__medifly_bandit_cache__) {
    global.__medifly_bandit_cache__ = {};
  }
  return global.__medifly_bandit_cache__;
}

export interface BanditContext {
  airport: string;
  medClass: string;
  form: string;
  season: number;
  weekday: number;
  riskPenalty: number;
  fxVolatility: number;
}

export function contextToVector(ctx: BanditContext): Vector {
  const airportHash = hashString(ctx.airport) % 1000;
  const medHash = hashString(ctx.medClass) % 1000;
  const formHash = hashString(ctx.form) % 1000;
  return [
    normalizeHash(airportHash),
    normalizeHash(medHash),
    normalizeHash(formHash),
    ctx.season,
    ctx.weekday / 7,
    ctx.riskPenalty,
    ctx.fxVolatility,
    1,
  ];
}

function normalizeHash(value: number) {
  return value / 1000;
}

function hashString(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function ensureModel(key: string): ModelCache {
  const cache = getCache();
  if (cache[key]) {
    if (!cache[key].AInv) {
      cache[key].AInv = invertMatrix(cache[key].A);
    }
    return cache[key];
  }

  const stored = loadBanditState(key, DIMENSION);
  const model: ModelCache = { A: stored.A, b: stored.b, lastKey: key };
  model.AInv = invertMatrix(model.A);
  cache[key] = model;
  return model;
}

export function score(key: string, context: BanditContext): { value: number; theta: Vector } {
  const model = ensureModel(key);
  const x = contextToVector(context);
  const theta = matrixVectorMultiply(model.AInv!, model.b);
  const exploitation = dot(theta, x);
  const exploration = Math.sqrt(dot(x, matrixVectorMultiply(model.AInv!, x)));
  return {
    value: exploitation + EXPLORATION_ALPHA * exploration,
    theta,
  };
}

export function update(key: string, context: BanditContext, reward: number) {
  const cache = ensureModel(key);
  const x = contextToVector(context);
  const outer = outerProduct(x);
  cache.A = addMatrices(cache.A, outer);
  cache.b = addVectors(cache.b, scaleVector(x, reward));
  cache.AInv = invertMatrix(cache.A);
  saveBanditState(key, {
    A: cache.A,
    b: cache.b,
    lastUpdated: new Date().toISOString(),
  });
}

function dot(a: Vector, b: Vector) {
  return a.reduce((acc, val, idx) => acc + val * (b[idx] ?? 0), 0);
}

function scaleVector(v: Vector, scalar: number): Vector {
  return v.map((val) => val * scalar);
}

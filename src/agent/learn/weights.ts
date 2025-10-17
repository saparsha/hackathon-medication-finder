import { loadWeights, saveWeights, WeightState } from "./featureStore";

const LEARNING_RATE = 0.05;

declare global {
  // eslint-disable-next-line no-var
  var __medifly_weights_cache__: WeightState | undefined;
}

export interface WeightFeatures {
  risk: number;
  time: number;
  rel: number;
}

function getCache(): WeightState {
  if (!global.__medifly_weights_cache__) {
    global.__medifly_weights_cache__ = loadWeights();
  }
  return global.__medifly_weights_cache__;
}

export function getWeights(): WeightState {
  return getCache();
}

export function updateWeights(
  chosen: { utility: number; features: WeightFeatures },
  alternatives: { utility: number; features: WeightFeatures }[]
) {
  const weights = getCache();
  const shouldAdjust = alternatives.some((alt) => alt.utility > chosen.utility + 1e-6);
  if (!shouldAdjust) {
    return;
  }

  for (const alt of alternatives) {
    if (alt.utility <= chosen.utility) continue;
    const deltaRisk = chosen.features.risk - alt.features.risk;
    const deltaTime = chosen.features.time - alt.features.time;
    const deltaRel = chosen.features.rel - alt.features.rel;

    weights.risk -= LEARNING_RATE * deltaRisk;
    weights.time -= LEARNING_RATE * deltaTime;
    weights.rel -= LEARNING_RATE * deltaRel;
  }

  const clamp = (value: number) => Math.min(Math.max(value, 0.05), 0.9);
  weights.risk = clamp(weights.risk);
  weights.time = clamp(weights.time);
  weights.rel = clamp(weights.rel);
  weights.updatedAt = new Date().toISOString();
  global.__medifly_weights_cache__ = weights;
  saveWeights(weights);
}

import { initSentryBreadcrumb } from "../../services/sentry";

type DriftKey = string;

interface DriftState {
  mean: number;
  m2: number;
  count: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __medifly_drift_state__: Map<DriftKey, DriftState> | undefined;
}

function getStore(): Map<DriftKey, DriftState> {
  if (!global.__medifly_drift_state__) {
    global.__medifly_drift_state__ = new Map();
  }
  return global.__medifly_drift_state__;
}

export interface DriftUpdate {
  zScore: number;
  mean: number;
  variance: number;
  anomaly: boolean;
}

export function updateDrift(key: DriftKey, value: number): DriftUpdate {
  const store = getStore();
  const state = store.get(key) ?? { mean: 0, m2: 0, count: 0 };
  state.count += 1;
  const delta = value - state.mean;
  state.mean += delta / state.count;
  const delta2 = value - state.mean;
  state.m2 += delta * delta2;
  store.set(key, state);

  const variance = state.count > 1 ? state.m2 / (state.count - 1) : 0.0001;
  const std = Math.sqrt(variance);
  const zScore = std === 0 ? 0 : (value - state.mean) / std;
  const anomaly = Math.abs(zScore) > 3;

  if (anomaly) {
    initSentryBreadcrumb("drift", "Price anomaly detected", { key, value, zScore });
  }

  return { zScore, mean: state.mean, variance, anomaly };
}

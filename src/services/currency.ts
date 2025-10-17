import { readFileSync } from "fs";
import { join } from "path";
import { initSentryBreadcrumb } from "./sentry";

interface FxSeed {
  USD: number;
  timestamp: string;
}

type FxTable = Record<string, FxSeed>;

let cache: FxTable | null = null;

function loadSeeds(): FxTable {
  if (cache) return cache;
  const filePath = join(process.cwd(), "src/data/seeds/fx.json");
  const data = readFileSync(filePath, "utf-8");
  cache = JSON.parse(data) as FxTable;
  return cache;
}

export interface FxResult {
  usd: number;
  rate: number;
  confidence: number;
}

export function toUSD(value: number, currency: string): FxResult {
  if (currency === "USD") {
    return { usd: value, rate: 1, confidence: 1 };
  }

  const table = loadSeeds();
  const fx = table[currency];
  if (!fx) {
    initSentryBreadcrumb("fx", "Missing FX seed", { currency });
    return { usd: value, rate: 1, confidence: 0.2 };
  }

  const usd = value * fx.USD;
  return { usd, rate: fx.USD, confidence: 0.9 };
}

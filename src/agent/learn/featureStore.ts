import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { Matrix, Vector } from "../../lib/math";

const STATE_DIR = join(process.cwd(), "src/learn/state");

function ensureStateDir() {
  mkdirSync(STATE_DIR, { recursive: true });
}

export interface SourceStats {
  alpha: number;
  beta: number;
  successEwma: number;
  latencyEwma: number;
}

export type SourceStatsTable = Record<string, SourceStats>;

export interface BanditState {
  A: Matrix;
  b: Vector;
  lastUpdated: string;
}

export interface CorridorEntry {
  city: string;
  country: string;
  confirmations: number;
  volatility: number;
  lastSeen: string;
}

export type CorridorTable = Record<string, CorridorEntry[]>;

export interface WeightState {
  risk: number;
  time: number;
  rel: number;
  updatedAt: string;
}

function readJson<T>(file: string, fallback: T): T {
  try {
    const raw = readFileSync(file, "utf-8");
    return JSON.parse(raw) as T;
  } catch (err) {
    return fallback;
  }
}

function writeJson<T>(file: string, value: T) {
  ensureStateDir();
  writeFileSync(file, JSON.stringify(value, null, 2));
}

export function loadSources(): SourceStatsTable {
  return readJson(join(STATE_DIR, "sources.json"), {} as SourceStatsTable);
}

export function saveSources(table: SourceStatsTable) {
  writeJson(join(STATE_DIR, "sources.json"), table);
}

export function loadBanditState(key: string, dimension: number): BanditState {
  const fallback: BanditState = {
    A: Array.from({ length: dimension }, (_, i) =>
      Array.from({ length: dimension }, (_, j) => (i === j ? 1 : 0))
    ),
    b: Array.from({ length: dimension }, () => 0),
    lastUpdated: new Date().toISOString(),
  };
  return readJson(join(STATE_DIR, `bandit.${key}.json`), fallback);
}

export function saveBanditState(key: string, state: BanditState) {
  writeJson(join(STATE_DIR, `bandit.${key}.json`), state);
}

export function loadWeights(): WeightState {
  return readJson(join(STATE_DIR, "weights.json"), {
    risk: 0.3,
    time: 0.2,
    rel: 0.1,
    updatedAt: new Date().toISOString(),
  });
}

export function saveWeights(state: WeightState) {
  writeJson(join(STATE_DIR, "weights.json"), state);
}

export function loadCorridors(): CorridorTable {
  return readJson(join(STATE_DIR, "corridors.json"), {} as CorridorTable);
}

export function saveCorridors(table: CorridorTable) {
  writeJson(join(STATE_DIR, "corridors.json"), table);
}

import { NormalizedDrug } from "../types";

const CONTROLLED_SUBSTANCES = new Set<string>([
  "oxycodone",
  "fentanyl",
  "amphetamine",
  "morphine",
]);

interface AliasEntry {
  substance: string;
  brand: string;
  class: string;
  atc: string;
  aliases: string[];
  defaultForm: string;
}

const KNOWN_ALIASES: Record<string, AliasEntry> = {
  semaglutide: {
    substance: "semaglutide",
    brand: "Ozempic",
    class: "glp1",
    atc: "A10BJ06",
    aliases: ["ozempic", "rybelsus", "wegovy"],
    defaultForm: "pen",
  },
  finasteride: {
    substance: "finasteride",
    brand: "Propecia",
    class: "5-alpha-reductase",
    atc: "D11AX10",
    aliases: ["propecia"],
    defaultForm: "tablet",
  },
  risankizumab: {
    substance: "risankizumab",
    brand: "Skyrizi",
    class: "il23-inhibitor",
    atc: "L04AC18",
    aliases: ["skyrizi"],
    defaultForm: "pen",
  },
};

const FORM_SYNONYMS: Record<string, string> = {
  pens: "pen",
  injector: "pen",
  injection: "pen",
  tablet: "tablet",
  tablets: "tablet",
  pill: "tablet",
  pills: "tablet",
  capsule: "capsule",
  capsules: "capsule",
};

function extractStrength(query: string): string {
  const strengthMatch = query.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu)/i);
  if (!strengthMatch) return "";
  return `${strengthMatch[1]}${strengthMatch[2].toLowerCase()}`;
}

function extractForm(query: string, fallback: string): string {
  const tokens = query.toLowerCase().split(/[^a-z]+/g);
  for (const token of tokens) {
    if (FORM_SYNONYMS[token]) return FORM_SYNONYMS[token];
    if (token === "pen" || token === "tablet" || token === "capsule") return token;
  }
  return fallback;
}

function detectSubstance(query: string): AliasEntry | null {
  const lower = query.toLowerCase();
  for (const key of Object.keys(KNOWN_ALIASES)) {
    const entry = KNOWN_ALIASES[key];
    if (lower.includes(key) || entry.aliases.some((alias) => lower.includes(alias))) {
      return entry;
    }
  }
  const tokens = lower.split(/[^a-z]+/g);
  const first = tokens.find((token) => token.length > 3);
  if (!first) return null;
  if (CONTROLLED_SUBSTANCES.has(first)) {
    return null;
  }
  return {
    substance: first,
    brand: first,
    class: "unknown",
    atc: "",
    aliases: [],
    defaultForm: "tablet",
  };
}

export function isControlledSubstance(substance: string): boolean {
  return CONTROLLED_SUBSTANCES.has(substance.toLowerCase());
}

export function normalizeDrug(query: string): NormalizedDrug {
  const strength = extractStrength(query);
  const entry = detectSubstance(query);
  if (!entry) {
    throw new Error("Unable to normalize substance or controlled substance detected");
  }

  const form = extractForm(query, entry.defaultForm);

  const normalized: NormalizedDrug = {
    substance: entry.substance,
    brandMaybe: entry.brand,
    form,
    strength: strength || "unspecified",
    class: entry.class,
    atc: entry.atc,
    aliases: [entry.substance, entry.brand, ...entry.aliases].filter(Boolean),
  };

  return normalized;
}

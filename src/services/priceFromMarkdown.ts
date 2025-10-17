export type ParsedPrice = {
  price: number;
  currency: "USD" | "EUR" | "TRY" | "MXN" | "BRL" | "GBP";
  sourceUrl: string;
  pack?: string;
  brand?: string;
  pharmacy?: string;
};

const NUMBER_PATTERN = "([0-9]{1,3}(?:[\\s.,][0-9]{3})*(?:[.,][0-9]{2})?|[0-9]+(?:[.,][0-9]{2})?)";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&");
}

function makePatterns(symbols: string[]): RegExp[] {
  const patterns: RegExp[] = [];
  symbols.forEach((symbol) => {
    const escaped = escapeRegex(symbol);
    patterns.push(new RegExp(`${escaped}\\s?${NUMBER_PATTERN}`, "gi"));
    patterns.push(new RegExp(`${NUMBER_PATTERN}\\s?${escaped}`, "gi"));
  });
  return patterns;
}

const CURRENCIES: Array<{
  code: ParsedPrice["currency"];
  patterns: RegExp[];
}> = [
  { code: "USD", patterns: makePatterns(["$", "USD", "US$", "usd"]) },
  { code: "EUR", patterns: makePatterns(["€", "EUR", "eur"]) },
  { code: "TRY", patterns: makePatterns(["₺", "TRY", "TL", "try", "tl"]) },
  { code: "MXN", patterns: makePatterns(["R$", "MXN", "MX$", "Mex$", "mxn"]) },
  { code: "BRL", patterns: makePatterns(["R$", "BRL", "brl"]) },
  { code: "GBP", patterns: makePatterns(["£", "GBP", "gbp"]) },
];

const PACK_RX = /(\d+\s?(?:x|×)\s?\d+(?:\s?(?:ml|mg))?|\bpen\b|\btablet\b|\bcapsule\b|\bpack\b)/i;
const BRAND_RX = /\b(Ozempic|Rybelsus|Wegovy|Propecia|Finasteride|Semaglutide)\b/i;
const PHARMACY_RX = /\b(Pharmacy|Farmacia|Farmácia|Pharmacie|Botica|Drugstore)\b[^\n,.;]*/i;

export function extractPrices(markdownOrText: string, url: string, countryCode: string): ParsedPrice[] {
  if (!markdownOrText) return [];
  const results: ParsedPrice[] = [];

  for (const { code, patterns } of CURRENCIES) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(markdownOrText)) !== null) {
        const captured = match[1];
        const numeric = parseNumericToken(captured);
        if (!Number.isFinite(numeric) || numeric <= 0) continue;

        const contextIndex = match.index;
        const window = markdownOrText.slice(Math.max(0, contextIndex - 160), contextIndex + 160);

      const pack = window.match(PACK_RX)?.[0]?.trim();
      const brand = window.match(BRAND_RX)?.[0]?.trim();
      const pharmacy = window.match(PHARMACY_RX)?.[0]?.trim();

        results.push({
          price: numeric,
          currency: disambiguateDollar(code, countryCode, url),
          sourceUrl: url,
          pack: pack || undefined,
          brand: brand || undefined,
          pharmacy: pharmacy || undefined,
        });
      }
    }
  }

  const seen = new Set<string>();
  return results.filter((item) => {
    const key = `${item.currency}-${Math.round(item.price)}-${item.sourceUrl}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function disambiguateDollar(
  code: ParsedPrice["currency"],
  country: string,
  url: string
): ParsedPrice["currency"] {
  if (code === "USD") {
    if (country === "MX" || url.endsWith(".mx")) return "MXN";
    if (country === "BR" || url.endsWith(".br")) return "BRL";
  }
  return code;
}

function parseNumericToken(raw: string): number {
  const trimmed = raw.replace(/[^0-9.,\s]/g, "").trim();
  if (!trimmed) return NaN;

  const compact = trimmed.replace(/\s+/g, "");

  const commaIndex = compact.lastIndexOf(",");
  const dotIndex = compact.lastIndexOf(".");

  if (commaIndex !== -1 && dotIndex !== -1) {
    if (commaIndex > dotIndex) {
      // comma as decimal, dots as thousands
      const normalized = compact.replace(/\./g, "").replace(/,/g, ".");
      return Number(normalized);
    }
    // dot as decimal, comma as thousands
    const normalized = compact.replace(/,/g, "");
    return Number(normalized);
  }

  if (commaIndex !== -1) {
    const fractionalLength = compact.length - commaIndex - 1;
    if (fractionalLength === 2) {
      return Number(compact.replace(/,/g, "."));
    }
    return Number(compact.replace(/,/g, ""));
  }

  if (dotIndex !== -1) {
    const fractionalLength = compact.length - dotIndex - 1;
    if (fractionalLength === 2) {
      return Number(compact);
    }
    return Number(compact.replace(/\./g, ""));
  }

  return Number(compact);
}

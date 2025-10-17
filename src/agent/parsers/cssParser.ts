import { ParserInput, ParserResult } from "./ensemble";

export async function cssParser(input: ParserInput): Promise<ParserResult> {
  const start = Date.now();
  const { seed } = input;
  if (!seed) {
    return { success: false, parser: "cssParser", latencyMs: Date.now() - start, reason: "missing seed" };
  }

  if (seed.domain === "bosphorushealth.tr") {
    return {
      success: false,
      parser: "cssParser",
      latencyMs: Date.now() - start,
      reason: "schema change",
    };
  }

  return {
    success: true,
    parser: "cssParser",
    latencyMs: Date.now() - start,
    priceLocal: seed.priceLocal,
    currency: seed.currency,
    packSize: seed.packSize,
    dataTimestamp: seed.lastVerified,
  };
}

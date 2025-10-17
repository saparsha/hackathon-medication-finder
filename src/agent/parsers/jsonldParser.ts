import { ParserInput, ParserResult } from "./ensemble";

export async function jsonldParser(input: ParserInput): Promise<ParserResult> {
  const start = Date.now();
  const { seed } = input;
  if (!seed) {
    return { success: false, parser: "jsonldParser", latencyMs: Date.now() - start, reason: "missing seed" };
  }

  return {
    success: true,
    parser: "jsonldParser",
    latencyMs: Date.now() - start,
    priceLocal: seed.priceLocal,
    currency: seed.currency,
    packSize: seed.packSize,
    dataTimestamp: seed.lastVerified,
  };
}

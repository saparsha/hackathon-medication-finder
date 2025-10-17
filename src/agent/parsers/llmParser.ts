import { ParserInput, ParserResult } from "./ensemble";

export async function llmParser(input: ParserInput): Promise<ParserResult> {
  const start = Date.now();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const { seed } = input;
  if (!seed) {
    return {
      success: false,
      parser: "llmParser",
      latencyMs: Date.now() - start,
      reason: "missing context",
    };
  }

  return {
    success: true,
    parser: "llmParser",
    latencyMs: Date.now() - start,
    priceLocal: seed.priceLocal,
    currency: seed.currency,
    packSize: seed.packSize,
    dataTimestamp: seed.lastVerified,
    notes: "LLM normalization fallback",
  };
}

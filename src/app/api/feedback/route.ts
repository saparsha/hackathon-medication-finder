import { NextResponse } from "next/server";
import { z } from "zod";
import { withSentry } from "../../../services/sentry";
import { getBundle, getJobBundles } from "../../../agent/state";
import { updateReliability } from "../../../agent/learn/reliability";
import { update as updateBandit } from "../../../agent/learn/bandit";
import { buildBanditContext, computeTimePenalty, riskPenalty } from "../../../agent/optimize";
import { updateWeights } from "../../../agent/learn/weights";

const bodySchema = z.object({
  jobId: z.string().min(1),
  bundleId: z.string().min(1),
  event: z.enum(["price_honored", "stock_out", "price_mismatch"]),
  metadata: z.record(z.any()).optional(),
});

const reliabilityMap: Record<string, string> = {
  price_honored: "user_confirm_price_honored",
  stock_out: "stock_out",
  price_mismatch: "price_mismatch",
};

export const POST = withSentry(async (request: Request) => {
  const json = await request.json().catch(() => ({}));
  const payload = bodySchema.parse(json);

  const bundle = getBundle(payload.bundleId);
  if (!bundle) {
    return NextResponse.json({ error: "bundle not found" }, { status: 404 });
  }

  const reliabilityEvent = reliabilityMap[payload.event];
  bundle.priceRows.forEach((row) => updateReliability(row.domain, reliabilityEvent));

  const primaryFlight = bundle.flightQuotes[0];
  const airport = primaryFlight?.origin ?? payload.metadata?.airport ?? "LAX";
  const riskCost = riskPenalty(bundle.legality.risk) * bundle.pharmacyPriceUSD;
  const timePenalty = computeTimePenalty(primaryFlight?.durationHours ?? 18);
  const volatility = Math.min(Math.abs(bundle.driftScore ?? 0.1) + 0.1, 0.8);

  const context = buildBanditContext({
    airport,
    normalized: bundle.normalized,
    riskCost,
    fxVolatility: volatility,
  });

  const baseReward = (bundle.savingsUSD - riskCost - timePenalty) / bundle.usCashPriceUSD;
  const reward =
    payload.event === "price_honored"
      ? Math.max(baseReward, 0.05)
      : -Math.max(Math.abs(baseReward) || 0.05, 0.05);

  updateBandit(bundle.normalized.class || "general", context, reward);

  if (payload.event === "price_honored") {
    const alternatives = getJobBundles(payload.jobId)
      .filter((b) => b.id !== bundle.id)
      .map((b) => {
        const altRisk = riskPenalty(b.legality.risk) * b.pharmacyPriceUSD;
        const altTime = computeTimePenalty(b.flightQuotes[0]?.durationHours ?? 18);
        const altUtility = (b.savingsUSD - altRisk - altTime) / b.usCashPriceUSD;
        return {
          utility: altUtility,
          features: {
            risk: altRisk,
            time: altTime,
            rel: 1 - (b.reliabilityMean ?? 0.7),
          },
        };
      });

    updateWeights(
      {
        utility: baseReward,
        features: {
          risk: riskCost,
          time: timePenalty,
          rel: 1 - (bundle.reliabilityMean ?? 0.7),
        },
      },
      alternatives
    );
  }

  return NextResponse.json({ ok: true });
});

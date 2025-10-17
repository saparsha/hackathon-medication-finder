import { NextResponse } from "next/server";
import { z } from "zod";
import { runFlow } from "../../../agent/flow";
import { withSentry } from "../../../services/sentry";

const bodySchema = z.object({
  query: z.string().min(1, "query is required"),
  airport: z.string().min(3, "airport is required").default("LAX"),
});

export const POST = withSentry(async (request: Request) => {
  const json = await request.json().catch(() => ({}));
  const { query, airport } = bodySchema.parse(json);
  const jobId = crypto.randomUUID();

  runFlow({ jobId, query, airport }).catch((error) => {
    console.error("Flow execution failed", error);
  });

  return NextResponse.json({ jobId });
});

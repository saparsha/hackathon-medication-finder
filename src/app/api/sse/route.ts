import { NextResponse } from "next/server";
import { topic } from "../../../agent/util";
import { sub } from "../../../services/redpanda";
import { withSentry } from "../../../services/sentry";
import { getJobBundles } from "../../../agent/state";

const encoder = new TextEncoder();

export const GET = withSentry(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");
  if (!jobId) {
    return NextResponse.json({ error: "jobId query param is required" }, { status: 400 });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode(`event: heartbeat\ndata: ${JSON.stringify({ ok: true })}\n\n`));
      const existingBundles = getJobBundles(jobId);
      if (existingBundles.length) {
        for (const bundle of existingBundles) {
          controller.enqueue(
            encoder.encode(
              `event: bundle_final\ndata: ${JSON.stringify({
                jobId,
                type: "bundle_final",
                payload: bundle,
                ts: new Date().toISOString(),
              })}\n\n`
            )
          );
        }
      }
      const unsubscribe = await sub(topic(jobId), (event) => {
        controller.enqueue(
          encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
        );
      });

      const close = () => {
        if (typeof unsubscribe === "function") {
          unsubscribe();
        } else if (unsubscribe) {
          Promise.resolve(unsubscribe()).catch(() => undefined);
        }
        try {
          controller.close();
        } catch (err) {
          console.error("Failed to close SSE controller", err);
        }
      };

      request.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
});

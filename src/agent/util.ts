import { pub } from "../services/redpanda";

type EventType =
  | "step"
  | "price_row"
  | "flight_quote"
  | "bundle_final"
  | "anomaly"
  | "parser_switch"
  | "reliability_update"
  | "error";

export function topic(jobId: string): string {
  return `medifly:${jobId}`;
}

interface PublishOptions {
  jobId: string;
  type: EventType;
  payload: unknown;
}

async function publish({ jobId, type, payload }: PublishOptions) {
  const event = {
    jobId,
    type,
    payload,
    ts: new Date().toISOString(),
  };
  await pub(topic(jobId), event);
}

export async function publishStep(jobId: string, phase: string, data?: unknown) {
  await publish({ jobId, type: "step", payload: { phase, data } });
}

export async function publishEvent(jobId: string, type: EventType, data: unknown) {
  await publish({ jobId, type, payload: data });
}

import { initSentryBreadcrumb } from "./sentry";

type StepFn<T> = () => Promise<T> | T;

export interface StepResult<T> {
  step: string;
  didError: boolean;
  value?: T;
  error?: unknown;
  startedAt: number;
  finishedAt: number;
}

export async function orchestrateStep<T>(jobId: string, step: string, fn: StepFn<T>): Promise<StepResult<T>> {
  const startedAt = Date.now();
  initSentryBreadcrumb("orchestrator", `Step ${step} started`, { jobId });
  try {
    const value = await fn();
    const finishedAt = Date.now();
    initSentryBreadcrumb("orchestrator", `Step ${step} finished`, {
      jobId,
      durationMs: finishedAt - startedAt,
    });
    return { step, didError: false, value, startedAt, finishedAt };
  } catch (error) {
    const finishedAt = Date.now();
    initSentryBreadcrumb("orchestrator", `Step ${step} failed`, {
      jobId,
      durationMs: finishedAt - startedAt,
    });
    return { step, didError: true, error, startedAt, finishedAt };
  }
}

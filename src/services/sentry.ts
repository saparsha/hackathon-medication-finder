import * as Sentry from "@sentry/nextjs";

export function initSentryBreadcrumb(category: string, message: string, data?: Record<string, unknown>) {
  Sentry.addBreadcrumb({ category, message, data });
}

export function captureSentryException(error: unknown, context?: Record<string, unknown>) {
  Sentry.captureException(error, { extra: context });
}

export function setSentryTags(tags: Record<string, string>) {
  Sentry.configureScope((scope) => {
    Object.entries(tags).forEach(([key, value]) => {
      scope.setTag(key, value);
    });
  });
}

export function setSentryContext(name: string, context: Record<string, unknown>) {
  Sentry.configureScope((scope) => {
    scope.setContext(name, context);
  });
}

export async function withSentrySpan<T>(op: string, description: string, callback: () => Promise<T>): Promise<T> {
  return Sentry.startSpan({ op, description }, callback);
}

export function withSentry<T extends (...args: any[]) => Promise<any>>(fn: T): T {
  return (async (...args: Parameters<T>) => {
    try {
      return await fn(...args);
    } catch (err) {
      captureSentryException(err, { args });
      throw err;
    }
  }) as T;
}

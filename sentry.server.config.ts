import { init } from "@sentry/nextjs";

init({
  dsn: process.env.SENTRY_DSN || "",
  enabled: !!process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
});

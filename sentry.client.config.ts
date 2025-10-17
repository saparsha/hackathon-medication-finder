import { init, captureConsoleIntegration, browserTracingIntegration } from "@sentry/nextjs";

init({
  dsn: process.env.SENTRY_DSN || "",
  enabled: !!process.env.SENTRY_DSN,
  integrations: [
    browserTracingIntegration(),
    captureConsoleIntegration({ levels: ["error"] }),
  ],
  tracesSampleRate: 0.1,
});

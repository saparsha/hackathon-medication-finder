# MediFly Compare

MediFly Compare aligns U.S. cash medication prices with vetted international travel corridors, combining pharmacy quotes, flights, legality annotations, and self-improving reliability models.

## Setup

1. `cp .env.local.example .env.local`
2. Ensure `USE_IN_MEMORY_BUS=true` for offline runs.
3. `pnpm install`
4. `pnpm dev`
5. Visit `http://localhost:3000`

## Compliance & guarded behavior

- Informational only; no clinical guidance or sourcing of controlled substances.
- Requires valid prescription, identity match, and adherence to import limits.
- Flags cold-chain requirements and risk levels per corridor.
- Feedback loops ignore or reject controlled substances by design.

## Sponsor tools stubs

| Tool                | Integration summary |
| ------------------- | ------------------- |
| Apify               | `services/apify.ts` seeds with parser ensemble; ready for live actor toggle. |
| Redpanda / Kafka    | `services/redpanda.ts` in-memory bus with feature flag; Kafka wiring behind the same API. |
| StackAI / Airia     | `services/stackOrchestrator.ts` wraps each agent step with Sentry breadcrumbs. |
| Sentry              | `sentry.client.config.ts`, `sentry.server.config.ts`, plus breadcrumbs across parser, drift, retry paths. |

## Limitations & future work

- Seeds cover semaglutide and finasteride only; live integrations are stubbed.
- Scheduler/cron for continuous retraining not included.
- PDF export and shareable link (bonus tasks) not yet implemented.
- Additional anomaly remediation (auto-recrawl) and customs documentation workflows are planned.

## Project layout

See `src/agent/flow.ts` for orchestration, `src/services` for data providers, and `src/ui` for streaming UI components.

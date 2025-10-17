# MediFly Compare

MediFly Compare aligns U.S. cash medication prices with vetted international travel corridors, combining pharmacy quotes, flights, legality annotations, and self-improving reliability models.

## Setup

1. `cp .env.local.example .env.local`
2. Ensure `USE_IN_MEMORY_BUS=true` for offline runs.
3. `pnpm install`
4. `pnpm dev`
5. Visit `http://localhost:3000`

## 3-minute demo script

1. **Kickoff (0:00 – 0:30)**
   - Open `http://localhost:3000`.
   - Input `semaglutide 1 mg pen`, keep airport `LAX`, submit. Mention the guardrails banner.
2. **Streaming pipeline (0:30 – 1:30)**
   - On `/compare`, highlight the live step timeline: start → normalized → countries → prices → flights → optimize.
   - Call out the parser fallback badge when Istanbul triggers a schema switch (from seeds).
   - Point to anomaly badges if they appear; note Sentry breadcrumbs flowing in the background.
3. **Results walkthrough (1:30 – 2:15)**
   - Review Istanbul, Mexico City, Lisbon cards. Compare Total Trip vs U.S. cash price, savings %, and confidence chip.
   - Open “Sources & lineage” for Istanbul: emphasize parser lineage, reliability mean, and flight seed provenance.
4. **Self-improvement loop (2:15 – 2:45)**
   - Click “Proceed” on Istanbul. Mention the feedback hitting reliability Beta, LinUCB bandit update, and weight tuning.
   - Re-run the same search; note faster time-to-first bundle and raised confidence (Thompson sampling warm-start).
5. **Resilience check (2:45 – 3:00)**
   - Highlight the Istanbul parser fallback signal (cssParser → jsonldParser) and the associated Sentry breadcrumb.
   - Mention sponsor touchpoints: Apify seeds & actors, Redpanda-compatible bus (in-memory fallback), StackAI/Airia orchestrator stubs, and Sentry observability.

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

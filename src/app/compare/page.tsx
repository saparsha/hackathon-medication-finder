"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bundle, PriceRow } from "../../types";
import { LiveSteps } from "../../ui/LiveSteps";
import { ResultCard } from "../../ui/ResultCard";
import { Loader } from "../../ui/Loader";

const STEP_ORDER = ["start", "normalized", "countries", "prices", "flights", "optimize", "done"] as const;
type StepName = (typeof STEP_ORDER)[number];

type StepState = {
  status: "pending" | "active" | "done";
  info?: string;
};

interface StreamEvent<T = unknown> {
  jobId: string;
  type: string;
  payload: T;
  ts: string;
}

export default function ComparePage() {
  const params = useSearchParams();
  const jobId = params.get("jobId");
  const [stepState, setStepState] = useState<Record<StepName, StepState>>(() => {
    const initial: Record<StepName, StepState> = {
      start: { status: "pending" },
      normalized: { status: "pending" },
      countries: { status: "pending" },
      prices: { status: "pending" },
      flights: { status: "pending" },
      optimize: { status: "pending" },
      done: { status: "pending" },
    };
    return initial;
  });
  const [signals, setSignals] = useState<string[]>([]);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [priceRows, setPriceRows] = useState<PriceRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!jobId) return;
    const source = new EventSource(`/api/sse?jobId=${jobId}`);
    setConnected(true);

    const updateStep = (phase: StepName, info?: string) => {
      setStepState((prev) => {
        const next = { ...prev };
        const targetIndex = STEP_ORDER.indexOf(phase);
        if (targetIndex === -1) {
          return prev;
        }
        STEP_ORDER.forEach((name, idx) => {
          if (idx < targetIndex) {
            next[name] = { status: "done", info: next[name]?.info };
          } else if (name === phase) {
            next[name] = { status: phase === "done" ? "done" : "active", info };
          } else if (next[name].status === "active") {
            next[name] = { status: "pending", info: next[name]?.info };
          }
        });
        if (phase === "done") {
          next.done = { status: "done", info };
        }
        return next;
      });
    };

    const addSignal = (text: string) => {
      setSignals((prev) => [text, ...prev].slice(0, 6));
    };

    const handleEvent = (type: string, payload: any) => {
      switch (type) {
        case "step": {
          if (!payload || typeof payload !== "object") break;
          const phase = (payload as { phase: StepName }).phase;
          const data: any = (payload as { data?: unknown }).data;
          let info: string | undefined;
          if (Array.isArray(data)) {
            info = data.join(", ");
          } else if (data?.count) {
            info = `${data.count} items`;
          } else if (data?.bundles) {
            info = `${data.bundles} bundles`;
          } else if (data?.substance) {
            info = data.substance;
          }
          updateStep(phase, info);
          break;
        }
        case "price_row": {
          setPriceRows((prev) => {
            const exists = prev.some((row) => row.id === payload.id);
            if (exists) return prev;
            return [...prev, payload];
          });
          break;
        }
        case "bundle_final": {
          setBundles((prev) => {
            const map = new Map(prev.map((bundle) => [bundle.id, bundle]));
            const incoming = payload as Bundle;
            map.set(incoming.id, incoming);
            return Array.from(map.values()).sort((a, b) => b.savingsUSD - a.savingsUSD);
          });
          break;
        }
        case "error": {
          setError(payload.message ?? "Unexpected error");
          break;
        }
        case "parser_switch": {
          addSignal(`Parser fallback for ${payload.domain}`);
          break;
        }
        case "anomaly": {
          addSignal(`Anomaly ${payload.city} z=${payload.zScore?.toFixed?.(2) ?? payload.zScore}`);
          break;
        }
        default:
          break;
      }
    };

    const listeners = ["step", "price_row", "bundle_final", "parser_switch", "anomaly", "error"];
    listeners.forEach((event) => {
      source.addEventListener(event, (message) => {
        const data = (message as MessageEvent<string>).data;
        try {
          const parsed = JSON.parse(data) as StreamEvent;
          handleEvent(event, parsed.payload ?? parsed);
        } catch (err) {
          console.error("Failed to parse SSE payload", err);
        }
      });
    });

    source.onerror = () => {
      setError("Connection lost");
      setConnected(false);
      source.close();
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [jobId]);

  const stepList = useMemo(
    () =>
      STEP_ORDER.map((step) => ({
        label: step,
        status: stepState[step].status,
        info: stepState[step].info,
      })),
    [stepState]
  );

  const sendFeedback = async (bundle: Bundle, type: "price_honored" | "price_mismatch" | "stock_out") => {
    const response = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: jobId ?? bundle.jobId, bundleId: bundle.id, event: type }),
    });
    if (!response.ok) {
      throw new Error("Feedback failed");
    }
  };

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">Live comparison</h1>
        <p className="text-sm text-slate-600">
          Streaming job {jobId}. Keep this tab open; the ranking will improve as reliability updates and bandits learn.
        </p>
        {!connected && <Loader label="Reconnecting" />}
        {error && <p className="text-sm text-rose-600">{error}</p>}
      </header>

      <div className="grid gap-6 md:grid-cols-[300px_1fr]">
        <LiveSteps steps={stepList} events={signals} />
        <section className="space-y-4">
          {bundles.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Waiting for bundles...
            </div>
          )}
          {bundles.map((bundle) => (
            <ResultCard key={bundle.id} bundle={bundle} onFeedback={(type) => sendFeedback(bundle, type)} />
          ))}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-xs text-slate-600">
        <p>
          Compliance reminder: verify prescription validity, refrigerate GLP-1 pens during transit, and declare medications at customs. This tool provides informational comparisons only.
        </p>
      </section>
    </main>
  );
}

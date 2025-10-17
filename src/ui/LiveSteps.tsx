interface LiveStep {
  label: string;
  status: "pending" | "active" | "done";
  info?: string;
}

export function LiveSteps({ steps, events }: { steps: LiveStep[]; events: string[] }) {
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Live steps</h3>
        <ul className="mt-3 space-y-3">
          {steps.map((step) => (
            <li key={step.label} className="flex items-start gap-3">
              <span
                className={`mt-0.5 h-3 w-3 rounded-full ${
                  step.status === "done"
                    ? "bg-emerald-500"
                    : step.status === "active"
                    ? "bg-amber-500 animate-pulse"
                    : "bg-slate-300"
                }`}
              />
              <div>
                <div className="text-sm font-medium text-slate-700">{step.label}</div>
                {step.info && <div className="text-xs text-slate-500">{step.info}</div>}
              </div>
            </li>
          ))}
        </ul>
      </div>
      {events.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-slate-600">Signals</h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {events.map((event, index) => (
              <span
                key={`${event}-${index}`}
                className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-600"
              >
                {event}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Bundle } from "../types";

export function SourcesDrawer({ bundle }: { bundle: Bundle }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-2 text-sm font-medium text-slate-700"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>Sources & lineage</span>
        <span className="text-xs text-brand-dark">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <div>
            <div className="font-semibold text-slate-700">Pharmacy</div>
            {bundle.priceRows.map((row) => (
              <div key={row.id} className="mt-1 space-y-0.5">
                <div className="flex items-center justify-between">
                  <a href={row.url} target="_blank" rel="noreferrer" className="text-brand-dark underline">
                    {row.pharmacy}
                  </a>
                  <span>{new Date(row.timestamp).toLocaleDateString()}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-slate-500">
                  <span>Parser: {row.parser}</span>
                  {row.parserSuccessRate && <span>Reliability mean: {(row.parserSuccessRate * 100).toFixed(0)}%</span>}
                  {row.parserLatencyMs && <span>Latency: {row.parserLatencyMs} ms</span>}
                </div>
              </div>
            ))}
          </div>
          <div>
            <div className="font-semibold text-slate-700">Flights</div>
            {bundle.flightQuotes.map((flight) => (
              <div key={flight.id} className="mt-1">
                <div className="flex items-center justify-between">
                  <span>
                    {flight.origin} → {flight.destinationCity}
                  </span>
                  <span>{flight.carrier}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-slate-500">
                  <span>
                    ${flight.priceUSD.toFixed(0)} ({flight.currency})
                  </span>
                  <span>
                    {flight.departDate} - {flight.returnDate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

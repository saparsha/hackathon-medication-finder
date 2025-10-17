"use client";

import { useState } from "react";
import { Bundle } from "../types";
import { Badges } from "./Badges";
import { SourcesDrawer } from "./SourcesDrawer";

export function ResultCard({ bundle, onFeedback }: { bundle: Bundle; onFeedback: (type: "price_honored" | "price_mismatch" | "stock_out") => Promise<void>; }) {
  const [pending, setPending] = useState<"price_honored" | "price_mismatch" | "stock_out" | null>(null);

  const handleClick = async (type: "price_honored" | "price_mismatch" | "stock_out") => {
    setPending(type);
    try {
      await onFeedback(type);
    } finally {
      setPending(null);
    }
  };

  const savingsPositive = bundle.savingsUSD >= 0;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            {bundle.city}, {bundle.country}
          </h3>
          <p className="text-sm text-slate-500">{bundle.pharmacy}</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-slate-900">${bundle.totalTripUSD.toFixed(0)}</div>
          <div className={`text-sm ${savingsPositive ? "text-emerald-600" : "text-rose-600"}`}>
            {savingsPositive ? "+" : ""}{bundle.savingsPct.toFixed(1)}% vs U.S.
          </div>
        </div>
      </div>

      <Badges
        confidence={bundle.confidence}
        rxRequired={bundle.legality.rxRequired}
        risk={bundle.legality.risk}
        coldChain={bundle.legality.coldChain}
      />

      <div className="grid grid-cols-2 gap-4 text-sm text-slate-600">
        <div>
          <div className="font-semibold text-slate-700">Breakdown</div>
          <ul className="mt-1 space-y-1">
            <li>Pharmacy: ${bundle.pharmacyPriceUSD.toFixed(2)}</li>
            <li>Flights: ${bundle.flightUSD.toFixed(2)}</li>
            <li>Local fees: ${bundle.localFeesUSD.toFixed(2)}</li>
            <li>U.S. cash price: ${bundle.usCashPriceUSD.toFixed(2)}</li>
          </ul>
        </div>
        <div>
          <div className="font-semibold text-slate-700">Legality</div>
          <p className="mt-1 text-xs leading-relaxed">{bundle.legality.importNote}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleClick("price_honored")}
          className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand"
          disabled={pending !== null}
        >
          {pending === "price_honored" ? "Submitting..." : "Proceed"}
        </button>
        <button
          type="button"
          onClick={() => handleClick("price_mismatch")}
          className="rounded-lg border border-rose-300 px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
          disabled={pending !== null}
        >
          {pending === "price_mismatch" ? "Reporting..." : "Report mismatch"}
        </button>
      </div>

      <SourcesDrawer bundle={bundle} />
    </div>
  );
}

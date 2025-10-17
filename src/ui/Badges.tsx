import { RiskLevel } from "../types";

function chipColor(value: number) {
  if (value >= 80) return "bg-emerald-100 text-emerald-700";
  if (value >= 60) return "bg-amber-100 text-amber-700";
  return "bg-rose-100 text-rose-700";
}

function riskColor(risk: RiskLevel) {
  switch (risk) {
    case "low":
      return "bg-emerald-100 text-emerald-700";
    case "medium":
      return "bg-amber-100 text-amber-700";
    case "high":
      return "bg-rose-100 text-rose-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export interface BadgesProps {
  confidence: number;
  rxRequired: boolean;
  risk: RiskLevel;
  coldChain: boolean;
}

export function Badges({ confidence, rxRequired, risk, coldChain }: BadgesProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <span className={`rounded-full px-3 py-1 text-xs font-medium ${chipColor(confidence)}`}>
        Confidence {confidence}%
      </span>
      {rxRequired && (
        <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-700">
          RX required
        </span>
      )}
      <span className={`rounded-full px-3 py-1 text-xs font-medium ${riskColor(risk)}`}>
        Risk {risk}
      </span>
      {coldChain && (
        <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-700">
          Cold chain
        </span>
      )}
    </div>
  );
}

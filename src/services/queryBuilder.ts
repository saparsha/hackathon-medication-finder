import { CORRIDORS, Corridor } from "./corridors";

export interface NormDrug {
  substance: string;
  form: string;
  strength: string;
}

export function queriesForCountry(norm: NormDrug, code: Corridor): string[] {
  const base = [norm.substance, norm.form, norm.strength].filter(Boolean).join(" ").trim();
  const corridor = CORRIDORS[code];
  const queries = [
    `${base} ${corridor.phrase}`.trim(),
    `${base} ${corridor.altPhrase}`.trim(),
    `${base} ${corridor.city} ${corridor.currency}`.trim(),
  ];
  if (corridor.extra) {
    queries.push(`${base} ${corridor.extra}`.trim());
  }
  const unique = Array.from(new Set(queries.filter(Boolean)));
  return unique.length ? unique.slice(0, 3) : [base];
}

"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader } from "../ui/Loader";

const forms = [
  { value: "pen", label: "Injection Pen" },
  { value: "tablet", label: "Tablet" },
  { value: "capsule", label: "Capsule" },
];

export default function SearchPage() {
  const router = useRouter();
  const [medication, setMedication] = useState("semaglutide");
  const [strength, setStrength] = useState("1 mg");
  const [form, setForm] = useState("pen");
  const [airport, setAirport] = useState("LAX");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const query = `${medication} ${strength} ${form}`.trim();
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, airport }),
      });
      if (!response.ok) {
        throw new Error("Search failed");
      }
      const data = await response.json();
      router.push(`/compare?jobId=${data.jobId}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-12 px-6 py-12">
      <section className="space-y-4">
        <h1 className="text-3xl font-bold text-slate-900">MediFly Compare</h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Compare U.S. cash prices with verified international corridors, round-trip flights, and legality notes.
          Bring your prescription, respect import limits, and consult your clinician before acting.
        </p>
      </section>

      <form onSubmit={onSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col text-sm text-slate-700">
            Medication
            <input
              className="mt-1 rounded-lg border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              value={medication}
              onChange={(e) => setMedication(e.target.value)}
              placeholder="Semaglutide"
              required
            />
          </label>
          <label className="flex flex-col text-sm text-slate-700">
            Strength
            <input
              className="mt-1 rounded-lg border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              value={strength}
              onChange={(e) => setStrength(e.target.value)}
              placeholder="1 mg"
            />
          </label>
          <label className="flex flex-col text-sm text-slate-700">
            Form
            <select
              className="mt-1 rounded-lg border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              value={form}
              onChange={(e) => setForm(e.target.value)}
            >
              {forms.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm text-slate-700">
            Home airport
            <input
              className="mt-1 rounded-lg border border-slate-200 px-3 py-2 uppercase focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              value={airport}
              onChange={(e) => setAirport(e.target.value.toUpperCase())}
              placeholder="LAX"
              maxLength={3}
              required
            />
          </label>
        </div>

        {error && <p className="text-sm text-rose-600">{error}</p>}

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand"
          disabled={pending}
        >
          {pending ? <Loader label="Starting job" /> : "Compare travel corridors"}
        </button>
      </form>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-700">
        <h2 className="font-semibold">Guardrails</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>No controlled substances or narcotics supported.</li>
          <li>Requires documented prescription matching traveler name.</li>
          <li>Always check customs limits; cold-chain meds need proof of temperature control.</li>
        </ul>
      </section>
    </main>
  );
}

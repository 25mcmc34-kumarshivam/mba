"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Row = {
  subject: string;
  origin: string;
  year: string;
  slot: string;
  set: string;
  topic: string;
  difficulty: string;
  count: number;
};
type Stats = {
  total: number;
  byTopic: Record<string, { easy: number; moderate: number; difficult: number; total: number }>;
  rows: Row[];
  sets: string[];
};
type Sel = {
  subjects: string[];
  origins: string[];
  years: string[];
  slots: string[];
  topics: string[];
  difficulties: string[];
};
type Dim = keyof Sel;

const FIELD: Record<Dim, keyof Row> = {
  subjects: "subject",
  origins: "origin",
  years: "year",
  slots: "slot",
  topics: "topic",
  difficulties: "difficulty",
};
const ORDER: Dim[] = ["subjects", "origins", "years", "slots", "topics", "difficulties"];
const EMPTY: Sel = { subjects: [], origins: [], years: [], slots: [], topics: [], difficulties: [] };

// A row passes if it matches every selected filter, except the filter named in `skip`.
function passes(r: Row, s: Sel, skip?: Dim) {
  return ORDER.every((d) => d === skip || s[d].length === 0 || s[d].includes(r[FIELD[d]] as string));
}

// Options for one filter with counts, computed from rows that match the other filters.
function optionsFor(rows: Row[], s: Sel, dim: Dim) {
  const counts = new Map<string, number>();
  for (const r of rows) {
    if (!passes(r, s, dim)) continue;
    const v = r[FIELD[dim]] as string;
    counts.set(v, (counts.get(v) ?? 0) + r.count);
  }
  return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

const LABEL: Record<Dim, string> = {
  subjects: "Subject",
  origins: "Source",
  years: "Year",
  slots: "Slot",
  topics: "Topic",
  difficulties: "Level",
};

export default function PracticePage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [sel, setSel] = useState<Sel>(EMPTY);
  const [count, setCount] = useState(20);
  const [mode, setMode] = useState<"practice" | "timed">("practice");
  const [timeLimitMin, setTimeLimitMin] = useState(30);
  const [unseenFirst, setUnseenFirst] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  const rows = useMemo(() => stats?.rows ?? [], [stats]);

  function toggle(dim: Dim, value: string) {
    setSel((prev) => ({
      ...prev,
      [dim]: prev[dim].includes(value) ? prev[dim].filter((v) => v !== value) : [...prev[dim], value],
    }));
  }

  const matching = useMemo(
    () => rows.filter((r) => passes(r, sel)).reduce((sum, r) => sum + r.count, 0),
    [rows, sel],
  );

  const query = new URLSearchParams({
    subjects: sel.subjects.join(","),
    origins: sel.origins.join(","),
    years: sel.years.join(","),
    slots: sel.slots.join(","),
    topics: sel.topics.join(","),
    difficulties: sel.difficulties.join(","),
    limit: String(count),
  }).toString();

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/tests/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjects: sel.subjects,
        origins: sel.origins,
        years: sel.years,
        slots: sel.slots,
        topics: sel.topics,
        difficulties: sel.difficulties,
        count,
        mode,
        timeLimitMin,
        unseenFirst,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Could not create test");
    router.push(`/test/${data.id}`);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Create a test</h1>
      <p className="text-sm text-slate-600">
        Pick a subject, then a source, year, slot, topic and level. Each option shows how many questions match.
        Leave a filter empty to include everything.
      </p>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-5 rounded-xl bg-white p-5 shadow-sm">
          {!stats ? (
            <p className="text-slate-500">Loading...</p>
          ) : rows.length === 0 ? (
            <p className="text-slate-500">No questions yet. Import questions first.</p>
          ) : (
            ORDER.map((dim) => {
              const opts = optionsFor(rows, sel, dim);
              return (
                <div key={dim}>
                  <h2 className="mb-2 font-semibold">{LABEL[dim]}</h2>
                  {opts.length === 0 ? (
                    <p className="text-sm text-slate-400">None match the other filters.</p>
                  ) : (
                    <div className={`grid grid-cols-1 gap-2 ${dim === "topics" ? "sm:grid-cols-2" : ""}`}>
                      {opts.map(([value, n]) => (
                        <label key={value || "none"} className="flex items-center gap-2 text-sm">
                          <input type="checkbox" checked={sel[dim].includes(value)} onChange={() => toggle(dim, value)} />
                          <span className={dim === "difficulties" ? "capitalize" : ""}>{value || "—"}</span>
                          <span className="text-slate-400">({n})</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>

        <section className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Test settings</h2>
          <label className="block text-sm">
            Number of questions
            <input type="number" min={1} max={200} value={count} onChange={(e) => setCount(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2" />
          </label>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === "practice"} onChange={() => setMode("practice")} /> Practice (no timer)
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === "timed"} onChange={() => setMode("timed")} /> Timed
            </label>
          </div>
          {mode === "timed" && (
            <label className="block text-sm">
              Time limit (minutes)
              <input type="number" min={1} max={300} value={timeLimitMin} onChange={(e) => setTimeLimitMin(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2" />
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={unseenFirst} onChange={(e) => setUnseenFirst(e.target.checked)} />
            Show questions I have not seen yet first
          </label>

          <p className="text-sm text-slate-600">Questions matching these filters: <b>{matching}</b></p>
          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex flex-wrap gap-3">
            <button onClick={start} disabled={busy || matching === 0}
              className="rounded bg-[var(--accent)] px-4 py-2 font-medium text-white disabled:opacity-50">
              {busy ? "Creating..." : "Start test"}
            </button>
            <a href={`/api/pdf?${query}`}
              className="rounded border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Download this selection as PDF
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}

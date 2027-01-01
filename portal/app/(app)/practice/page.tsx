"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

// One row per (source, year, slot, subject, topic, level) with how many questions it holds.
type Row = { subject: string; origin: string; year: string; slot: string; set: string; topic: string; difficulty: string; count: number };
type Stats = { total: number; rows: Row[] };

// The official CET paper has 200 questions. Pace used for the timed tests: 150 minutes for 200 questions.
const MINUTES_PER_QUESTION = 0.75;
const LEVELS = ["easy", "moderate", "difficult"] as const;
const SOURCE_DEFAULT = "CET PYQ";

function uniq(list: string[]) {
  return [...new Set(list)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export default function PracticePage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [source, setSource] = useState(SOURCE_DEFAULT);
  const [year, setYear] = useState("");
  const [slot, setSlot] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("");
  const [count, setCount] = useState(50);
  const [perTopic, setPerTopic] = useState(20);
  const [mode, setMode] = useState<"practice" | "timed">("practice");
  const [timeLimitMin, setTimeLimitMin] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/questions/stats?scope=test").then((r) => r.json()).then(setStats);
  }, []);

  const rows = useMemo(() => (stats?.rows ?? []).filter((r) => !source || r.origin === source), [stats, source]);

  // Each list is narrowed by the choices made above it, so every option shown has questions.
  const years = useMemo(() => uniq(rows.map((r) => r.year).filter(Boolean)).reverse(), [rows]);
  const slots = useMemo(() => uniq(rows.filter((r) => !year || r.year === year).map((r) => r.slot).filter(Boolean)), [rows, year]);
  const subjects = useMemo(
    () => uniq(rows.filter((r) => (!year || r.year === year) && (!slot || r.slot === slot)).map((r) => r.subject)),
    [rows, year, slot],
  );
  const topics = useMemo(
    () => uniq(rows.filter((r) => (!year || r.year === year) && (!slot || r.slot === slot) && (!subject || r.subject === subject)).map((r) => r.topic)),
    [rows, year, slot, subject],
  );

  const matching = useMemo(
    () => rows
      .filter((r) => (!year || r.year === year) && (!slot || r.slot === slot) && (!subject || r.subject === subject) && (!topic || r.topic === topic) && (!level || r.difficulty === level))
      .reduce((s, r) => s + r.count, 0),
    [rows, year, slot, subject, topic, level],
  );

  // Pre-built tests: every full paper, every section of every paper, and every topic.
  const papers = useMemo(() => {
    const m = new Map<string, { year: string; slot: string; count: number; sections: Map<string, number> }>();
    for (const r of rows) {
      if (!r.year || !r.slot) continue;
      const key = `${r.year}|${r.slot}`;
      if (!m.has(key)) m.set(key, { year: r.year, slot: r.slot, count: 0, sections: new Map() });
      const p = m.get(key)!;
      p.count += r.count;
      p.sections.set(r.subject, (p.sections.get(r.subject) ?? 0) + r.count);
    }
    return [...m.values()].sort((a, b) => (b.year + b.slot).localeCompare(a.year + a.slot, undefined, { numeric: true }));
  }, [rows]);

  const topicCards = useMemo(() => {
    const m = new Map<string, { subject: string; topic: string; count: number }>();
    for (const r of rows) {
      const key = `${r.subject}|${r.topic}`;
      if (!m.has(key)) m.set(key, { subject: r.subject, topic: r.topic, count: 0 });
      m.get(key)!.count += r.count;
    }
    return [...m.values()].sort((a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic));
  }, [rows]);

  async function start(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/tests/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origins: source ? [source] : [], ...body }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Could not create test");
    router.push(`/test/${data.id}`);
  }

  const customTimed = mode === "timed";

  return (
    <div className="space-y-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Practice tests</h1>
        <p className="text-slate-600">Start a ready-made test, or build your own by choosing from the lists. Each list only shows what exists for the choices above it.</p>
      </header>

      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Full papers (timed like the exam)</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {papers.map((p) => {
            const label = `CET ${p.year} Slot ${p.slot}`;
            const minutes = Math.round(p.count * MINUTES_PER_QUESTION);
            return (
              <div key={`${p.year}-${p.slot}`} className="flex flex-col gap-3 rounded-xl bg-white p-5 shadow-sm">
                <div>
                  <p className="text-base font-semibold">{label}</p>
                  <p className="text-sm text-slate-500">{p.count} questions · {minutes} minutes</p>
                </div>
                <ul className="space-y-1 text-xs text-slate-600">
                  {[...p.sections.entries()].map(([s, n]) => <li key={s}>{s}: {n}</li>)}
                </ul>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => start({ years: [p.year], slots: [p.slot], count: p.count, mode: "timed", timeLimitMin: minutes, unseenFirst: true })}
                  className="mt-auto rounded bg-slate-800 px-4 py-2 text-white disabled:opacity-40"
                >
                  Start full paper
                </button>
              </div>
            );
          })}
          {papers.length === 0 && <p className="text-sm text-slate-500">No papers yet.</p>}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Section tests</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {papers.flatMap((p) => [...p.sections.entries()].map(([s, n]) => {
            const minutes = Math.round(n * MINUTES_PER_QUESTION);
            return (
              <div key={`${p.year}-${p.slot}-${s}`} className="flex flex-col gap-2 rounded-xl bg-white p-4 shadow-sm">
                <p className="text-sm font-semibold">{s}</p>
                <p className="text-xs text-slate-500">CET {p.year} Slot {p.slot} · {n} questions · {minutes} minutes</p>
                <button type="button" disabled={busy}
                  onClick={() => start({ years: [p.year], slots: [p.slot], subjects: [s], count: n, mode: "timed", timeLimitMin: minutes, unseenFirst: true })}
                  className="mt-auto rounded bg-slate-800 px-3 py-1.5 text-sm text-white disabled:opacity-40">
                  Start section
                </button>
              </div>
            );
          }))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Topic practice (all papers)</h2>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Questions per topic</span>
            <select value={perTopic} onChange={(e) => setPerTopic(Number(e.target.value))} className="block rounded border px-3 py-2">
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={0}>All in the topic</option>
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topicCards.map((t) => (
            <div key={`${t.subject}|${t.topic}`} className="flex items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm font-semibold">{t.topic}</p>
                <p className="text-xs text-slate-500">{t.subject} · {t.count} questions</p>
              </div>
              <button type="button" disabled={busy}
                onClick={() => start({ subjects: [t.subject], topics: [t.topic], count: perTopic === 0 ? t.count : Math.min(perTopic, t.count), mode: "practice", unseenFirst: true })}
                className="rounded border px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-40">
                Practise {perTopic === 0 ? "all" : Math.min(perTopic, t.count)}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Build your own test</h2>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Source</span>
            <select value={source} onChange={(e) => { setSource(e.target.value); setYear(""); setSlot(""); setSubject(""); setTopic(""); }} className="w-full rounded border px-3 py-2">
              <option value="">All sources</option>
              {uniq((stats?.rows ?? []).map((r) => r.origin)).map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Year</span>
            <select value={year} onChange={(e) => { setYear(e.target.value); setSlot(""); setSubject(""); setTopic(""); }} className="w-full rounded border px-3 py-2">
              <option value="">All years</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Slot</span>
            <select value={slot} onChange={(e) => { setSlot(e.target.value); setSubject(""); setTopic(""); }} className="w-full rounded border px-3 py-2">
              <option value="">All slots</option>
              {slots.map((s) => <option key={s} value={s}>Slot {s}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Subject</span>
            <select value={subject} onChange={(e) => { setSubject(e.target.value); setTopic(""); }} className="w-full rounded border px-3 py-2">
              <option value="">All subjects</option>
              {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Topic</span>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full rounded border px-3 py-2">
              <option value="">All topics</option>
              {topics.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Level</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full rounded border px-3 py-2">
              <option value="">All levels</option>
              {LEVELS.map((l) => <option key={l} value={l} className="capitalize">{l}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Questions</span>
            <input type="number" min={1} max={5000} value={count} onChange={(e) => setCount(Math.min(5000, Math.max(1, Number(e.target.value) || 1)))} className="w-24 rounded border px-3 py-2" />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-slate-600">Mode</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as "practice" | "timed")} className="rounded border px-3 py-2">
              <option value="practice">Practice (no timer)</option>
              <option value="timed">Timed (exam style)</option>
            </select>
          </label>
          {customTimed && (
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Minutes</span>
              <input type="number" min={1} max={300} value={timeLimitMin} onChange={(e) => setTimeLimitMin(Number(e.target.value) || 1)} className="w-24 rounded border px-3 py-2" />
            </label>
          )}
          <span className="text-sm text-slate-500">{matching} questions match</span>
          <button
            type="button"
            disabled={busy || matching === 0}
            onClick={() => start({
              years: year ? [year] : [], slots: slot ? [slot] : [], subjects: subject ? [subject] : [],
              topics: topic ? [topic] : [], difficulties: level ? [level] : [],
              count: Math.min(count, matching), mode, timeLimitMin: customTimed ? timeLimitMin : null, unseenFirst: true,
            })}
            className="rounded bg-slate-800 px-5 py-2 text-white disabled:opacity-40"
          >
            Start test
          </button>
        </div>
      </section>
    </div>
  );
}

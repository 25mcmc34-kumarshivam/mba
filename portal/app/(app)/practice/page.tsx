"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Row = { set: string; topic: string; difficulty: string; count: number };
type Stats = {
  total: number;
  byTopic: Record<string, { easy: number; moderate: number; difficult: number; total: number }>;
  rows: Row[];
  sets: string[];
};
const DIFFS = ["easy", "moderate", "difficult"] as const;

export default function PracticePage() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [sets, setSets] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [difficulties, setDifficulties] = useState<string[]>([]);
  const [count, setCount] = useState(20);
  const [mode, setMode] = useState<"practice" | "timed">("practice");
  const [timeLimitMin, setTimeLimitMin] = useState(30);
  const [unseenFirst, setUnseenFirst] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  function toggle(list: string[], value: string, set: (v: string[]) => void) {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  // Topics and counts respect the chosen sets, so every number on screen matches what a test will use.
  const setRows = useMemo(
    () => (stats ? stats.rows.filter((r) => sets.length === 0 || sets.includes(r.set)) : []),
    [stats, sets],
  );
  const topicCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of setRows) map[r.topic] = (map[r.topic] ?? 0) + r.count;
    return map;
  }, [setRows]);
  const allTopics = useMemo(() => Object.keys(topicCounts).sort(), [topicCounts]);

  const matching = useMemo(
    () =>
      setRows
        .filter((r) => topics.length === 0 || topics.includes(r.topic))
        .filter((r) => difficulties.length === 0 || difficulties.includes(r.difficulty))
        .reduce((sum, r) => sum + r.count, 0),
    [setRows, topics, difficulties],
  );

  const query = new URLSearchParams({
    sets: sets.join(","),
    topics: topics.join(","),
    difficulties: difficulties.join(","),
    limit: String(count),
  }).toString();

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/tests/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sets, topics, difficulties, count, mode, timeLimitMin, unseenFirst }),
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
        Every test is new and saved to your history. Leave a filter empty to include everything.
      </p>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Set</h2>
          {!stats ? (
            <p className="text-slate-500">Loading...</p>
          ) : stats.sets.length === 0 ? (
            <p className="text-slate-500">No questions yet. Import questions first.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {stats.sets.map((s) => {
                const n = stats.rows.filter((r) => r.set === s).reduce((sum, r) => sum + r.count, 0);
                return (
                  <label key={s} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={sets.includes(s)} onChange={() => toggle(sets, s, setSets)} />
                    {s} <span className="text-slate-400">({n})</span>
                  </label>
                );
              })}
            </div>
          )}

          <h2 className="font-semibold">Topics</h2>
          {!stats ? null : allTopics.length === 0 ? (
            <p className="text-slate-500">No topics in the chosen set.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {allTopics.map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={topics.includes(t)} onChange={() => toggle(topics, t, setTopics)} />
                  {t} <span className="text-slate-400">({topicCounts[t]})</span>
                </label>
              ))}
            </div>
          )}

          <h2 className="font-semibold">Level</h2>
          <div className="flex flex-wrap gap-4">
            {DIFFS.map((d) => (
              <label key={d} className="flex items-center gap-2 text-sm capitalize">
                <input type="checkbox" checked={difficulties.includes(d)} onChange={() => toggle(difficulties, d, setDifficulties)} />
                {d}
              </label>
            ))}
          </div>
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
              className="rounded bg-indigo-600 px-4 py-2 font-medium text-white disabled:opacity-50">
              {busy ? "Creating..." : "Start test"}
            </button>
            <a href={`/api/pdf?${query}`}
              className="rounded border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Download this set as PDF
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}

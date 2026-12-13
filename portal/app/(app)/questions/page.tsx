"use client";

import { useEffect, useMemo, useState } from "react";

type Row = { set: string; topic: string; difficulty: string; count: number };
type Stats = {
  total: number;
  byTopic: Record<string, { easy: number; moderate: number; difficult: number; total: number }>;
  rows: Row[];
  sets: string[];
};
type Listed = {
  id: string;
  set: string;
  topic: string;
  subtopic?: string;
  difficulty: string;
  question: string;
  options: string[];
};
const LETTERS = ["A", "B", "C", "D", "E"];
const DIFFS = ["easy", "moderate", "difficult"] as const;

export default function QuestionBankPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [set, setSet] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [list, setList] = useState<Listed[] | null>(null);
  const [listCount, setListCount] = useState(0);

  useEffect(() => {
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams({ set, topic, difficulty }).toString();
    fetch(`/api/questions/list?${qs}`).then((r) => r.json()).then((d) => {
      setList(d.questions ?? []);
      setListCount(d.count ?? 0);
    });
  }, [set, topic, difficulty]);

  // Topics that exist in the chosen set (or in all sets).
  const topicsInSet = useMemo(() => {
    if (!stats) return [];
    return [...new Set(stats.rows.filter((r) => !set || r.set === set).map((r) => r.topic))].sort();
  }, [stats, set]);

  // Per-set breakdown: topic x level.
  const breakdown = useMemo(() => {
    if (!stats) return [];
    return stats.sets.map((s) => {
      const rows = stats.rows.filter((r) => r.set === s);
      const topics = [...new Set(rows.map((r) => r.topic))].sort();
      const byTopic = topics.map((t) => {
        const cell = { easy: 0, moderate: 0, difficult: 0, total: 0 };
        for (const r of rows.filter((x) => x.topic === t)) {
          const d = r.difficulty as (typeof DIFFS)[number];
          if (d in cell) cell[d] += r.count;
          cell.total += r.count;
        }
        return { topic: t, ...cell };
      });
      const total = rows.reduce((sum, r) => sum + r.count, 0);
      return { set: s, total, byTopic };
    });
  }, [stats]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Question bank</h1>
        <p className="text-sm text-slate-600">Total questions: <b>{stats?.total ?? "..."}</b></p>
      </div>

      {/* Breakdown by set */}
      {breakdown.map((b) => (
        <section key={b.set} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{b.set} <span className="text-slate-400">({b.total} questions)</span></h2>
            <a className="text-sm text-indigo-700 hover:underline"
              href={`/api/pdf?sets=${encodeURIComponent(b.set)}&limit=1000`}>
              Download this set as PDF
            </a>
          </div>
          <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left">
                <tr>
                  <th className="px-4 py-2">Topic</th>
                  <th className="px-4 py-2 text-right">Easy</th>
                  <th className="px-4 py-2 text-right">Moderate</th>
                  <th className="px-4 py-2 text-right">Difficult</th>
                  <th className="px-4 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {b.byTopic.map((r) => (
                  <tr key={r.topic} className="border-t border-slate-100">
                    <td className="px-4 py-2 font-medium">{r.topic}</td>
                    <td className="px-4 py-2 text-right">{r.easy}</td>
                    <td className="px-4 py-2 text-right">{r.moderate}</td>
                    <td className="px-4 py-2 text-right">{r.difficult}</td>
                    <td className="px-4 py-2 text-right font-semibold">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {stats && stats.sets.length === 0 && (
        <p className="text-sm text-slate-500">No questions yet. Run the import script.</p>
      )}

      {/* Browse questions with filters */}
      <section className="space-y-3">
        <h2 className="font-semibold">Browse questions</h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <select value={set} onChange={(e) => { setSet(e.target.value); setTopic(""); }}
            className="rounded border border-slate-300 px-3 py-2">
            <option value="">All sets</option>
            {stats?.sets.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={topic} onChange={(e) => setTopic(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
            <option value="">All topics</option>
            {topicsInSet.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
            <option value="">All levels</option>
            {DIFFS.map((d) => <option key={d} value={d} className="capitalize">{d}</option>)}
          </select>
          <span className="self-center text-slate-500">Showing {list?.length ?? 0} of {listCount}{listCount > 500 ? " (first 500)" : ""}</span>
        </div>

        <div className="space-y-3">
          {list?.map((q) => (
            <div key={q.id} className="rounded-xl bg-white p-4 text-sm shadow-sm">
              <div className="mb-1 flex flex-wrap gap-2 text-xs text-slate-500">
                <span className="rounded bg-slate-100 px-2 py-0.5">{q.set}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{q.topic}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">{q.difficulty}</span>
                <span className="px-2 py-0.5">{q.id}</span>
              </div>
              <p className="whitespace-pre-line font-medium">{q.question}</p>
              <ul className="mt-2 grid grid-cols-1 gap-1 text-slate-700 sm:grid-cols-2">
                {q.options.map((o, i) => (
                  <li key={i}>{LETTERS[i]}) {o}</li>
                ))}
              </ul>
            </div>
          ))}
          {list && list.length === 0 && <p className="text-slate-500">No questions match these filters.</p>}
        </div>
      </section>
    </div>
  );
}

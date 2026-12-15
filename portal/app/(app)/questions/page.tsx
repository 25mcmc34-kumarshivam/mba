"use client";

import { useEffect, useMemo, useState } from "react";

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
  slotTypes?: string[];
};
type Listed = {
  id: string;
  subject: string;
  origin: string;
  year: string;
  slot: string;
  set: string;
  topic: string;
  subtopic?: string;
  difficulty: string;
  question: string;
  options: string[];
  slotTypes?: string[];
  image?: string;
  imageContinued?: string;
};
const LETTERS = ["A", "B", "C", "D", "E"];
const DIFFS = ["easy", "moderate", "difficult"] as const;

export default function QuestionBankPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [subject, setSubject] = useState("");
  const [origin, setOrigin] = useState("");
  const [year, setYear] = useState("");
  const [slot, setSlot] = useState("");
  const [topic, setTopic] = useState("");
  const [slotType, setSlotType] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [list, setList] = useState<Listed[] | null>(null);
  const [listCount, setListCount] = useState(0);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  useEffect(() => {
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  // Changing a filter goes back to page 1.
  useEffect(() => { setPage(1); }, [subject, origin, year, slot, topic, slotType, difficulty]);

  useEffect(() => {
    const qs = new URLSearchParams({ subjects: subject, origins: origin, years: year, slots: slot, topics: topic, slotTypes: slotType, difficulties: difficulty, page: String(page), size: String(PAGE_SIZE) }).toString();
    fetch(`/api/questions/list?${qs}`).then((r) => r.json()).then((d) => {
      setList(d.questions ?? []);
      setListCount(d.count ?? 0);
    });
  }, [subject, origin, year, slot, topic, slotType, difficulty, page]);

  const pageCount = Math.max(1, Math.ceil(listCount / PAGE_SIZE));

  const rows = stats?.rows ?? [];

  // Each dropdown only offers values that exist under the choices made above it.
  const subjects = useMemo(() => [...new Set(rows.map((r) => r.subject))].sort(), [rows]);
  const origins = useMemo(
    () => [...new Set(rows.filter((r) => !subject || r.subject === subject).map((r) => r.origin))].sort(),
    [rows, subject],
  );
  const years = useMemo(
    () => [...new Set(rows.filter((r) => (!subject || r.subject === subject) && (!origin || r.origin === origin)).map((r) => r.year))].filter(Boolean).sort(),
    [rows, subject, origin],
  );
  const slots = useMemo(
    () =>
      [...new Set(rows.filter((r) =>
        (!subject || r.subject === subject) && (!origin || r.origin === origin) && (!year || r.year === year)).map((r) => r.slot))]
        .filter(Boolean).sort(),
    [rows, subject, origin, year],
  );
  const topics = useMemo(
    () =>
      [...new Set(rows.filter((r) =>
        (!subject || r.subject === subject) && (!origin || r.origin === origin) &&
        (!year || r.year === year) && (!slot || r.slot === slot)).map((r) => r.topic))].sort(),
    [rows, subject, origin, year, slot],
  );

  // Groups for the top section: subject -> set -> topic x level.
  const groups = useMemo(() => {
    const bySubject = new Map<string, Map<string, Row[]>>();
    for (const r of rows) {
      if (!bySubject.has(r.subject)) bySubject.set(r.subject, new Map());
      const sets = bySubject.get(r.subject)!;
      if (!sets.has(r.set)) sets.set(r.set, []);
      sets.get(r.set)!.push(r);
    }
    return [...bySubject.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([subj, sets]) => ({
      subject: subj,
      sets: [...sets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([setLabel, rs]) => {
        const topicNames = [...new Set(rs.map((r) => r.topic))].sort();
        const byTopic = topicNames.map((t) => {
          const cell = { topic: t, easy: 0, moderate: 0, difficult: 0, total: 0 };
          for (const r of rs.filter((x) => x.topic === t)) {
            const d = r.difficulty as (typeof DIFFS)[number];
            if (d in cell) cell[d] += r.count;
            cell.total += r.count;
          }
          return cell;
        });
        return { set: setLabel, total: rs.reduce((s, r) => s + r.count, 0), byTopic };
      }),
    }));
  }, [rows]);

  function reset(setter: (v: string) => void, value: string) {
    setter(value);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Question bank</h1>
        <p className="text-sm text-slate-600">Total questions: <b>{stats?.total ?? "..."}</b></p>
      </div>

      {groups.map((g) => (
        <section key={g.subject} className="space-y-4">
          <h2 className="text-xl font-semibold">{g.subject}</h2>
          {g.sets.map((s) => (
            <div key={s.set} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">{s.set} <span className="text-slate-400">({s.total} questions)</span></h3>
                <a className="text-sm text-[var(--accent-text)] hover:underline"
                  href={`/api/pdf?sets=${encodeURIComponent(s.set)}&limit=1000`}>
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
                    {s.byTopic.map((r) => (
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
            </div>
          ))}
        </section>
      ))}
      {stats && rows.length === 0 && <p className="text-sm text-slate-500">No questions yet. Run the import script.</p>}

      <section className="space-y-3">
        <h2 className="font-semibold">Browse questions</h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <select value={subject} onChange={(e) => { reset(setSubject, e.target.value); setOrigin(""); setYear(""); setSlot(""); setTopic(""); }}
            className="rounded border border-slate-300 px-3 py-2">
            <option value="">All subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={origin} onChange={(e) => { setOrigin(e.target.value); setYear(""); setSlot(""); setTopic(""); }}
            className="rounded border border-slate-300 px-3 py-2">
            <option value="">All sources</option>
            {origins.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <select value={year} onChange={(e) => { setYear(e.target.value); setSlot(""); setTopic(""); }}
            className="rounded border border-slate-300 px-3 py-2">
            <option value="">All years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={slot} onChange={(e) => { setSlot(e.target.value); setTopic(""); }}
            className="rounded border border-slate-300 px-3 py-2">
            <option value="">All slots</option>
            {slots.map((s) => <option key={s} value={s}>Slot {s}</option>)}
          </select>
          <select value={topic} onChange={(e) => setTopic(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
            <option value="">All topics</option>
            {topics.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          {(stats?.slotTypes?.length ?? 0) > 0 && (
            <select value={slotType} onChange={(e) => setSlotType(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
              <option value="">All slot types</option>
              {stats!.slotTypes!.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          )}
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
            <option value="">All levels</option>
            {DIFFS.map((d) => <option key={d} value={d} className="capitalize">{d}</option>)}
          </select>
          <span className="self-center text-slate-500">Showing {list?.length ?? 0} of {listCount}</span>
        </div>

        <div className="space-y-3">
          {list?.map((q) => (
            <div key={q.id} className="rounded-xl bg-white p-4 text-sm text-slate-900 shadow-sm">
              <div className="mb-1 flex flex-wrap gap-2 text-xs text-slate-500">
                <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent-text)]">{q.subject}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{q.origin}{q.year ? ` ${q.year}` : ""}{q.slot ? ` · Slot ${q.slot}` : ""}</span>
                {q.slotTypes?.map((t) => <span key={t} className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">{t}</span>)}
                <span className="rounded bg-slate-100 px-2 py-0.5">{q.topic}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">{q.difficulty}</span>
                <span className="px-2 py-0.5">{q.id}</span>
              </div>
              <p className="whitespace-pre-line text-base font-bold text-black">{q.question}</p>
              {q.image && <img src={q.image} alt={`Figure for ${q.id}`} loading="lazy" className="mt-2 w-full rounded border border-slate-200" />}
              {q.imageContinued && <img src={q.imageContinued} alt="" loading="lazy" className="mt-2 w-full rounded border border-slate-200" />}
              <ul className="mt-2 grid grid-cols-1 gap-1 text-slate-700 sm:grid-cols-2">
                {q.options.map((o, i) => (
                  <li key={i}>{LETTERS[i]}) {o}</li>
                ))}
              </ul>
            </div>
          ))}
          {list && list.length === 0 && <p className="text-slate-500">No questions match these filters.</p>}
        </div>

        <div className="flex items-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40">Previous</button>
          <span className="text-slate-600">Page {page} of {pageCount}</span>
          <button disabled={page >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      </section>
    </div>
  );
}

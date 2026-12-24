"use client";

import { useEffect, useMemo, useState } from "react";

type Meta = { papers: string[]; rows: { paper: string; subject: string; topic: string; count: number }[] };
type Q = { id: string; paper: string; subject: string; topic: string; difficulty: string; question: string; options: string[]; image?: string; imageContinued?: string };
type Ans = { id: string; answer: number; solution: string; whyNot?: unknown; concept?: string; pyqRef?: { paper?: string; question?: number | string; id?: string; match?: string } | null; tricks?: string };

const LETTERS = ["A", "B", "C", "D", "E"];
const DIFFS = ["easy", "moderate", "difficult"] as const;
const PAGE = 25;

function whyText(whyNot: unknown, i: number): string | null {
  if (Array.isArray(whyNot)) return whyNot[i] ? String(whyNot[i]) : null;
  if (whyNot && typeof whyNot === "object") {
    const v = (whyNot as Record<string, unknown>)[LETTERS[i]] ?? (whyNot as Record<string, unknown>)[String(i)];
    return v ? String(v) : null;
  }
  return null;
}

export default function SlotPracticePage() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [paper, setPaper] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Q[] | null>(null);
  const [count, setCount] = useState(0);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [answers, setAnswers] = useState<Record<string, Ans>>({});

  useEffect(() => {
    fetch("/api/practice?meta=1").then((r) => r.json()).then(setMeta);
  }, []);

  useEffect(() => { setPage(1); }, [paper, subject, topic, difficulty]);

  useEffect(() => {
    const qs = new URLSearchParams({ paper, subject, topic, difficulty, page: String(page), size: String(PAGE) }).toString();
    fetch(`/api/practice?${qs}`).then((r) => r.json()).then((d) => {
      setList(d.questions ?? []);
      setCount(d.count ?? 0);
    });
  }, [paper, subject, topic, difficulty, page]);

  const subjects = useMemo(
    () => [...new Set((meta?.rows ?? []).filter((r) => !paper || r.paper === paper).map((r) => r.subject))].sort(),
    [meta, paper],
  );
  const topics = useMemo(
    () => [...new Set((meta?.rows ?? []).filter((r) => (!paper || r.paper === paper) && (!subject || r.subject === subject)).map((r) => r.topic))].sort(),
    [meta, paper, subject],
  );

  async function showAnswer(id: string) {
    if (answers[id]) return;
    const d = await fetch(`/api/practice/answer?id=${encodeURIComponent(id)}`).then((r) => r.json());
    setAnswers((a) => ({ ...a, [id]: d }));
  }

  const pages = Math.max(1, Math.ceil(count / PAGE));

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Slot practice</h1>
        <p className="text-slate-600">
          Practise by paper, subject and topic. Choose an option, then press Show answer to see the correct answer, the solution and why each wrong option is wrong.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <select value={paper} onChange={(e) => { setPaper(e.target.value); setSubject(""); setTopic(""); }} className="rounded border border-slate-300 px-3 py-2">
          <option value="">Choose a paper</option>
          {(meta?.papers ?? []).map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={subject} onChange={(e) => { setSubject(e.target.value); setTopic(""); }} className="rounded border border-slate-300 px-3 py-2">
          <option value="">All subjects</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={topic} onChange={(e) => setTopic(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
          <option value="">All topics</option>
          {topics.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="rounded border border-slate-300 px-3 py-2">
          <option value="">All levels</option>
          {DIFFS.map((d) => <option key={d} value={d} className="capitalize">{d}</option>)}
        </select>
        <span className="self-center text-slate-500">{count} questions</span>
      </div>

      {!paper && <p className="text-slate-500">Choose a paper to start.</p>}

      <div className="space-y-4">
        {(list ?? []).map((q, n) => {
          const a = answers[q.id];
          const chosen = picked[q.id];
          return (
            <div key={q.id} className="rounded-xl bg-white p-4 text-sm text-slate-900 shadow-sm">
              <div className="mb-2 flex flex-wrap gap-2 text-xs text-slate-500">
                <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent-text)]">{q.subject}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{q.paper}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{q.topic}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">{q.difficulty}</span>
                <span className="text-slate-400">#{(page - 1) * PAGE + n + 1}</span>
              </div>
              <p className="whitespace-pre-line text-base">{q.question}</p>
              {q.image && <img src={q.image} alt="" className="my-3 max-w-full rounded border border-slate-200" />}
              {q.imageContinued && <img src={q.imageContinued} alt="" className="my-3 max-w-full rounded border border-slate-200" />}
              <div className="mt-3 space-y-2">
                {q.options.map((o, i) => {
                  const isRight = a && a.answer === i;
                  const isChosen = chosen === i;
                  const why = a ? whyText(a.whyNot, i) : null;
                  return (
                    <div key={i}>
                      <button
                        type="button"
                        onClick={() => setPicked((p) => ({ ...p, [q.id]: i }))}
                        className={`w-full rounded border px-3 py-2 text-left ${isRight ? "border-emerald-500 bg-emerald-50" : isChosen ? "border-slate-500 bg-slate-100" : "border-slate-200 hover:bg-slate-50"}`}
                      >
                        <span className="mr-2 font-semibold">{LETTERS[i]}.</span>{o}
                        {isRight && <span className="ml-2 text-emerald-700">correct</span>}
                      </button>
                      {a && why && !isRight && <p className="ml-2 mt-1 text-xs text-slate-600">{why}</p>}
                    </div>
                  );
                })}
              </div>
              <div className="mt-3">
                <button type="button" onClick={() => showAnswer(q.id)} className="rounded bg-slate-800 px-3 py-1.5 text-white">
                  {a ? "Answer shown" : "Show answer"}
                </button>
              </div>
              {a && (
                <div className="mt-3 space-y-2 rounded bg-slate-50 p-3">
                  <p><span className="font-semibold">Solution: </span>{a.solution}</p>
                  {a.concept && <p><span className="font-semibold">Concept: </span>{a.concept}</p>}
                  {a.tricks && <p><span className="font-semibold">Tip: </span>{a.tricks}</p>}
                  {a.pyqRef && a.pyqRef.paper && (
                    <p className="text-slate-600">Closest past question: {a.pyqRef.paper}, Q{String(a.pyqRef.question ?? "")}{a.pyqRef.match ? ` (${a.pyqRef.match})` : ""}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {paper && count > PAGE && (
        <div className="flex items-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-3 py-1.5 disabled:opacity-40">Previous</button>
          <span className="text-sm text-slate-600">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded border px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}

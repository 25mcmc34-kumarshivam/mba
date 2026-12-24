"use client";

import { useEffect, useMemo, useState } from "react";

type Meta = { papers: string[]; rows: { paper: string; subject: string; topic: string; count: number }[] };
type Q = { id: string; paper: string; subject: string; topic: string; difficulty: string; question: string; options: string[]; image?: string; imageContinued?: string };
type Ans = { id: string; answer: number; solution: string; whyNot?: unknown; concept?: string; tricks?: string; pyqRef?: { paper?: string; question?: number | string; match?: string } | null };

const LETTERS = ["A", "B", "C", "D", "E"];
const DIFFS = ["easy", "moderate", "difficult"] as const;
const PAGE = 25;
const CONFETTI = Array.from({ length: 28 }, (_, i) => i);
const CHEERS = ["Superb!", "Brilliant!", "You nailed it!", "Excellent!", "Outstanding!", "Spot on!"];

// Movement and burst animations for the answer feedback.
const STYLE = `
@keyframes pop { 0% { transform: scale(.2) rotate(-8deg); opacity: 0 } 55% { transform: scale(1.35) rotate(3deg); opacity: 1 } 80% { transform: scale(.95) rotate(-1deg) } 100% { transform: scale(1) rotate(0); opacity: 1 } }
@keyframes cheer { 0%,100% { transform: translateY(0) scale(1) } 50% { transform: translateY(-6px) scale(1.08) } }
.anim-cheer { display: inline-block; animation: pop .55s cubic-bezier(.2,1.6,.4,1) both, cheer 1s ease-in-out .55s infinite }
@keyframes shake { 0%,100% { transform: translateX(0) } 20%,60% { transform: translateX(-6px) } 40%,80% { transform: translateX(6px) } }
@keyframes burst { 0% { transform: translate(0,0) scale(1) rotate(0); opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) scale(.3) rotate(360deg); opacity: 0 } }
.anim-pop { animation: pop .45s ease-out both }
.anim-shake { animation: shake .5s ease-in-out both }
.confetti { position: absolute; width: 11px; height: 11px; border-radius: 3px; left: 50%; top: 50%; animation: burst 1.2s ease-out forwards }
`;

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
  const [result, setResult] = useState<Record<string, { ans: Ans; correct: boolean }>>({});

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

  async function submit(q: Q) {
    const i = picked[q.id];
    if (i === undefined || result[q.id]) return;
    const ans: Ans = await fetch(`/api/practice/answer?id=${encodeURIComponent(q.id)}`).then((r) => r.json());
    setResult((r) => ({ ...r, [q.id]: { ans, correct: ans.answer === i } }));
  }

  const pages = Math.max(1, Math.ceil(count / PAGE));

  return (
    <div className="space-y-6">
      <style>{STYLE}</style>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Slot practice</h1>
        <p className="text-slate-600">Pick an option, press Submit, and see if you are right. The correct answer and the solution appear after you submit.</p>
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
          const r = result[q.id];
          const chosen = picked[q.id];
          return (
            <div key={q.id} className="relative overflow-hidden rounded-xl bg-white p-4 text-sm text-slate-900 shadow-sm">
              {r?.correct && CONFETTI.map((c) => (
                <span key={c} className="confetti" style={{
                  background: ["#10b981", "#f59e0b", "#3b82f6", "#ec4899"][c % 4],
                  ["--dx" as string]: `${Math.cos(c * 0.9) * (90 + (c % 5) * 30)}px`,
                  ["--dy" as string]: `${Math.sin(c * 0.9) * (90 + (c % 5) * 30) - 40}px`,
                }} />
              ))}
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
                  const isRight = r && r.ans.answer === i;
                  const isWrongPick = r && !r.correct && chosen === i;
                  const isChosen = !r && chosen === i;
                  const why = r ? whyText(r.ans.whyNot, i) : null;
                  const cls = isRight
                    ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                    : isWrongPick
                      ? "border-red-500 bg-red-50 text-red-900 anim-shake"
                      : isChosen
                        ? "border-slate-600 bg-slate-100"
                        : "border-slate-200 hover:bg-slate-50";
                  return (
                    <div key={i}>
                      <button
                        type="button"
                        disabled={!!r}
                        onClick={() => setPicked((p) => ({ ...p, [q.id]: i }))}
                        className={`w-full rounded border px-3 py-2 text-left transition ${cls}`}
                      >
                        <span className="mr-2 font-semibold">{LETTERS[i]}.</span>{o}
                        {isRight && <span className={`ml-2 inline-block font-bold ${r?.correct ? "anim-cheer text-emerald-700 text-lg" : "anim-pop text-emerald-700"}`}>{r?.correct ? CHEERS[n % CHEERS.length] : "Correct answer"}</span>}
                        {isWrongPick && <span className="ml-2 font-semibold text-red-700">Not this one</span>}
                      </button>
                      {r && why && !isRight && <p className="ml-2 mt-1 text-xs text-slate-600">{why}</p>}
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                {!r && (
                  <button type="button" disabled={chosen === undefined} onClick={() => submit(q)}
                    className="rounded bg-slate-800 px-4 py-1.5 text-white disabled:opacity-40">
                    Submit
                  </button>
                )}
                {r && (
                  <span className={`rounded px-3 py-1 font-semibold ${r.correct ? "anim-cheer bg-emerald-100 text-emerald-800 text-lg" : "anim-pop bg-red-100 text-red-800"}`}>
                    {r.correct ? "Correct" : "Wrong"}
                  </span>
                )}
              </div>

              {r && (
                <div className="mt-3 space-y-2 rounded bg-slate-50 p-3">
                  <p><span className="font-semibold">Solution: </span>{r.ans.solution}</p>
                  {r.ans.concept && <p><span className="font-semibold">Concept: </span>{r.ans.concept}</p>}
                  {r.ans.tricks && <p><span className="font-semibold">Tip: </span>{r.ans.tricks}</p>}
                  {r.ans.pyqRef && r.ans.pyqRef.paper && (
                    <p className="text-slate-600">Closest past question: {r.ans.pyqRef.paper}, Q{String(r.ans.pyqRef.question ?? "")}{r.ans.pyqRef.match ? ` (${r.ans.pyqRef.match})` : ""}</p>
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

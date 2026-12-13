"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Q = {
  id: string;
  subject?: string;
  origin?: string;
  year?: number;
  slot?: number;
  topic: string;
  subtopic?: string;
  difficulty: string;
  question: string;
  options: string[];
  image?: string;
  imageContinued?: string;
};
type TestData = {
  id: string;
  title: string;
  mode: "practice" | "timed";
  timeLimitMin: number | null;
  status: string;
  attemptId: string | null;
  draft: Record<string, number | null>;
  questions: Q[];
};

const LETTERS = ["A", "B", "C", "D", "E"];

// Summarises where a test's questions come from: PYQ vs self-made, years/slots, topics, levels.
function describeTest(qs: Q[]) {
  const pyq = qs.filter((q) => q.origin?.includes("PYQ"));
  const selfMade = qs.filter((q) => q.origin === "Self-made");
  const other = qs.length - pyq.length - selfMade.length;
  const count = (items: string[]) => {
    const m = new Map<string, number>();
    for (const k of items) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return {
    total: qs.length,
    pyq: pyq.length,
    selfMade: selfMade.length,
    other,
    pyqSources: count(pyq.map((q) => (q.year ? `${q.year}${q.slot ? ` Slot ${q.slot}` : ""}` : "Unknown year"))),
    topics: count(qs.map((q) => q.topic)),
    levels: count(qs.map((q) => q.difficulty)),
  };
}

function TakeTestPageInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [test, setTest] = useState<TestData | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const startedAt = useRef<number>(Date.now());
  const loaded = useRef(false);
  const submitRef = useRef<() => void>(() => {});

  // Load the test; a draft from an earlier visit is restored.
  useEffect(() => {
    fetch(`/api/tests/${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Test not found");
        return r.json();
      })
      .then((data: TestData) => {
        if (data.status === "submitted" && data.attemptId) {
          router.replace(`/attempts/${data.attemptId}`);
          return;
        }
        setTest(data);
        setAnswers(data.draft ?? {});
        if (data.mode === "timed" && data.timeLimitMin) setSecondsLeft(data.timeLimitMin * 60);
        loaded.current = true;
      })
      .catch((e) => setError(e.message));
  }, [id, router]);

  // Autosave answers (debounced) so nothing is lost on refresh.
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      fetch(`/api/tests/${id}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
    }, 800);
    return () => clearTimeout(t);
  }, [answers, id]);

  const answeredCount = useMemo(() => Object.values(answers).filter((v) => v !== null && v !== undefined).length, [answers]);

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    const res = await fetch(`/api/tests/${id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, timeTakenSec: Math.round((Date.now() - startedAt.current) / 1000) }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSubmitting(false);
      setError(data.error ?? "Submit failed. Your answers are saved; try again.");
      return;
    }
    router.push(`/attempts/${data.attemptId}`);
  }
  submitRef.current = submit;

  // Countdown for timed tests; auto-submits at zero.
  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0) {
      submitRef.current();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => (s ?? 1) - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!test) return <p className="text-slate-500">Loading test...</p>;

  const mm = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const ss = secondsLeft !== null ? String(secondsLeft % 60).padStart(2, "0") : "";

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow">
        <div>
          <h1 className="text-xl font-semibold">{test.title}</h1>
          <p className="text-sm text-slate-600">Answered {answeredCount} / {test.questions.length}</p>
        </div>
        <div className="flex items-center gap-4">
          {secondsLeft !== null && (
            <span className={`font-mono text-lg ${secondsLeft < 60 ? "text-red-600" : ""}`}>{mm}:{ss}</span>
          )}
          <button
            onClick={() => {
              if (confirm("Submit this test now? You can still review it afterwards.")) submit();
            }}
            disabled={submitting}
            className="rounded bg-[var(--accent)] px-4 py-2 font-medium text-white disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit test"}
          </button>
        </div>
      </div>

      {(() => {
        const d = describeTest(test.questions);
        return (
          <details className="rounded-xl bg-white p-4 text-sm text-slate-900 shadow-sm">
            <summary className="cursor-pointer font-semibold">Test details</summary>
            <div className="mt-3 space-y-3">
              <p>
                <span className="font-semibold">{d.total}</span> questions: <span className="font-semibold">{d.pyq}</span> from previous-year papers (PYQ),{" "}
                <span className="font-semibold">{d.selfMade}</span> self-made{d.other ? `, ${d.other} other` : ""}.
              </p>
              {d.pyqSources.length > 0 && (
                <p>
                  <span className="font-semibold">PYQ papers used: </span>
                  {d.pyqSources.map(([k, n]) => `${k} (${n})`).join(", ")}
                </p>
              )}
              <div>
                <p className="font-semibold">Topics</p>
                <ul className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                  {d.topics.map(([t, n]) => (
                    <li key={t}>{t}: {n}</li>
                  ))}
                </ul>
              </div>
              <p>
                <span className="font-semibold">Levels: </span>
                {d.levels.map(([k, n]) => `${k} ${n}`).join(", ")}
              </p>
            </div>
          </details>
        );
      })()}

      <ol className="space-y-5">
        {test.questions.map((q, i) => (
          <li key={q.id} className="rounded-xl bg-white p-5 text-slate-900 shadow-sm">
            <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">
              {q.topic} {q.subtopic ? `- ${q.subtopic}` : ""} | {q.difficulty}
            </p>
            <p className="mb-3 text-base font-bold text-black">Q{i + 1}. {q.question}</p>
            {q.image && <img src={q.image} alt={`Figure for Q${i + 1}`} className="mb-3 w-full rounded border border-slate-200" />}
            {q.imageContinued && <img src={q.imageContinued} alt="" className="mb-3 w-full rounded border border-slate-200" />}
            <div className="space-y-2">
              {q.options.map((opt, idx) => (
                <label key={idx} className="flex cursor-pointer items-center gap-3 rounded border border-slate-200 px-3 py-2 text-slate-900 hover:bg-slate-50">
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === idx}
                    onChange={() => setAnswers((a) => ({ ...a, [q.id]: idx }))}
                  />
                  <span>{LETTERS[idx]}) {opt}</span>
                </label>
              ))}
              {answers[q.id] !== undefined && answers[q.id] !== null && (
                <button
                  className="text-xs text-slate-500 hover:underline"
                  onClick={() => setAnswers((a) => ({ ...a, [q.id]: null }))}
                >
                  Clear answer
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function TakeTestPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading...</p>}>
      <TakeTestPageInner />
    </Suspense>
  );
}

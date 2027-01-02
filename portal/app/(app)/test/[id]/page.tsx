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

// 3600 -> 1:00:00, 95 -> 01:35
function fmt(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

function TakeTestPageInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [test, setTest] = useState<TestData | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [started, setStarted] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [isFull, setIsFull] = useState(false);
  const startedAt = useRef<number>(0);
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

  // Track whether the browser is still in full screen during the test.
  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Clock tick while the test is running.
  useEffect(() => {
    if (!started) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [started]);

  const timed = test?.mode === "timed" && !!test.timeLimitMin;
  const remaining = timed && deadline !== null ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  const elapsed = started ? Math.floor((now - startedAt.current) / 1000) : 0;
  const isAnswered = (qid: string) => answers[qid] !== null && answers[qid] !== undefined;
  const answeredCount = useMemo(() => Object.values(answers).filter((v) => v !== null && v !== undefined).length, [answers]);

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    // Give up after 30 seconds so the button never sits on "Submitting..." forever.
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 30000);
    let data: { attemptId?: string; error?: string } = {};
    let ok = false;
    try {
      const res = await fetch(`/api/tests/${id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, timeTakenSec: Math.round((Date.now() - startedAt.current) / 1000) }),
        signal: ctrl.signal,
      });
      ok = res.ok;
      data = await res.json().catch(() => ({}));
    } catch {
      data = { error: "The submit took too long or the connection dropped. Your answers are saved; press Submit again." };
    } finally {
      clearTimeout(timeout);
    }
    if (!ok || !data.attemptId) {
      setSubmitting(false);
      setError(data.error ?? "Submit failed. Your answers are saved; try again.");
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    router.push(`/attempts/${data.attemptId}`);
  }
  submitRef.current = submit;

  // Timed test: submit automatically when the clock reaches zero.
  useEffect(() => {
    if (started && remaining === 0) submitRef.current();
  }, [started, remaining]);

  function beginTest() {
    startedAt.current = Date.now();
    setNow(Date.now());
    if (timed && test?.timeLimitMin) setDeadline(Date.now() + test.timeLimitMin * 60_000);
    setStarted(true);
    document.documentElement.requestFullscreen?.()?.catch(() => {});
  }

  function enterFullScreen() {
    document.documentElement.requestFullscreen?.()?.catch(() => {});
  }

  // Keyboard: 1-5 choose an option, arrow keys move between questions.
  useEffect(() => {
    if (!started || !test) return;
    const onKey = (e: KeyboardEvent) => {
      const q = test.questions[index];
      if (!q) return;
      if (e.key >= "1" && e.key <= "5") {
        const opt = Number(e.key) - 1;
        if (opt < q.options.length) setAnswers((a) => ({ ...a, [q.id]: opt }));
      } else if (e.key === "ArrowRight") {
        setIndex((i) => Math.min(test.questions.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, test, index]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!test) return <p className="text-slate-500">Loading test...</p>;

  const total = test.questions.length;

  // Before the test: a start screen. Starting it enters full screen and starts the clock.
  if (!started) {
    const d = describeTest(test.questions);
    return (
      <div className="mx-auto max-w-2xl space-y-6 rounded-xl bg-white p-8 text-slate-900 shadow">
        <div>
          <h1 className="text-2xl font-bold">{test.title}</h1>
          <p className="mt-1 text-slate-600">
            {total} questions · {timed ? `${test.timeLimitMin} minutes, timed like the exam` : "practice, no time limit (time taken is recorded)"}
          </p>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>The test opens in full screen. Press Esc to leave it; a banner will let you return.</li>
          {timed && <li>The clock starts when you press Start and the test submits itself at zero.</li>}
          <li>Answers are saved as you go. Use keys 1–5 to choose and the arrow keys to move.</li>
          <li>Colours in the palette: green means answered, grey means not answered yet.</li>
        </ul>
        <details className="rounded border border-slate-200 p-4 text-sm">
          <summary className="cursor-pointer font-semibold">What is in this test</summary>
          <div className="mt-3 space-y-2">
            <p>
              <span className="font-semibold">{d.total}</span> questions: <span className="font-semibold">{d.pyq}</span> from previous-year papers (PYQ),{" "}
              <span className="font-semibold">{d.selfMade}</span> self-made{d.other ? `, ${d.other} other` : ""}.
            </p>
            {d.pyqSources.length > 0 && <p><span className="font-semibold">PYQ papers: </span>{d.pyqSources.map(([k, n]) => `${k} (${n})`).join(", ")}</p>}
            <p><span className="font-semibold">Levels: </span>{d.levels.map(([k, n]) => `${k} ${n}`).join(", ")}</p>
          </div>
        </details>
        <div className="flex flex-wrap items-center gap-4">
          <button onClick={beginTest} className="rounded bg-emerald-600 px-6 py-3 text-lg font-semibold text-white hover:bg-emerald-700">
            Start test
          </button>
          <button onClick={() => router.push("/practice")} className="text-sm text-slate-600 hover:underline">
            Back to practice tests
          </button>
        </div>
      </div>
    );
  }

  const q = test.questions[index];
  const lowTime = remaining !== null && remaining <= 300;

  // The running test: full-screen exam layout.
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-5 py-3 text-white">
        <div>
          <p className="text-base font-semibold">{test.title}</p>
          <p className="text-sm text-slate-300">Answered {answeredCount} of {total}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-slate-300">{timed ? "Time left" : "Time taken"}</p>
            <p className={`font-mono text-3xl font-bold tabular-nums ${lowTime ? "text-red-400" : ""}`}>
              {timed && remaining !== null ? fmt(remaining) : fmt(elapsed)}
            </p>
          </div>
          <button
            onClick={() => {
              if (confirm("Submit this test now? You can still review it afterwards.")) submit();
            }}
            disabled={submitting}
            className="rounded bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit test"}
          </button>
        </div>
      </header>

      {!isFull && (
        <div className="flex items-center justify-between bg-amber-100 px-5 py-2 text-sm text-amber-900">
          <span>You left full screen. The clock is still running.</span>
          <button onClick={enterFullScreen} className="rounded bg-amber-600 px-3 py-1 font-semibold text-white">Return to full screen</button>
        </div>
      )}

      {error && <p className="bg-red-50 px-5 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex min-h-0 flex-1">
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span className="font-semibold">Question {index + 1} of {total}</span>
              <span className="capitalize">{q.topic}{q.subtopic ? ` · ${q.subtopic}` : ""} · {q.difficulty}</span>
            </div>
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <p className="text-lg font-semibold leading-relaxed text-black">{q.question}</p>
              {q.image && <img src={q.image} alt={`Figure for Q${index + 1}`} className="mt-4 w-full rounded border border-slate-200" />}
              {q.imageContinued && <img src={q.imageContinued} alt="" className="mt-4 w-full rounded border border-slate-200" />}
              <div className="mt-6 space-y-3">
                {q.options.map((opt, idx) => {
                  const selected = answers[q.id] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: idx }))}
                      className={`flex w-full items-center gap-4 rounded-lg border-2 px-4 py-3 text-left transition ${
                        selected ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${selected ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"}`}>
                        {LETTERS[idx]}
                      </span>
                      <span className="text-slate-900">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => setIndex((i) => i - 1)}
                  className="rounded border border-slate-300 bg-white px-4 py-2 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!isAnswered(q.id)}
                  onClick={() => setAnswers((a) => ({ ...a, [q.id]: null }))}
                  className="rounded border border-slate-300 bg-white px-4 py-2 disabled:opacity-40"
                >
                  Clear response
                </button>
              </div>
              <button
                type="button"
                disabled={index === total - 1}
                onClick={() => setIndex((i) => i + 1)}
                className="rounded bg-slate-800 px-5 py-2 font-semibold text-white disabled:opacity-40"
              >
                Save and next
              </button>
            </div>
          </div>
        </main>

        <aside className="hidden w-72 shrink-0 overflow-y-auto border-l border-slate-200 bg-white p-4 md:block">
          <p className="mb-3 text-sm font-semibold">Question palette</p>
          <div className="grid grid-cols-5 gap-2">
            {test.questions.map((qq, i) => (
              <button
                key={qq.id}
                type="button"
                onClick={() => setIndex(i)}
                className={`h-9 rounded text-sm font-semibold ${i === index ? "ring-2 ring-blue-600 ring-offset-1" : ""} ${
                  isAnswered(qq.id) ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-700"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-1 text-xs text-slate-600">
            <p><span className="mr-1 inline-block h-3 w-3 rounded bg-emerald-500 align-middle" /> Answered</p>
            <p><span className="mr-1 inline-block h-3 w-3 rounded bg-slate-200 align-middle" /> Not answered</p>
          </div>
        </aside>
      </div>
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

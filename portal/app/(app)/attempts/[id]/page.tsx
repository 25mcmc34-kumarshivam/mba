"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";

type Q = { id: string; topic: string; difficulty: string; question: string; options: string[]; answer: number; solution: string; tricks?: string; image?: string; imageContinued?: string };
type Result = { questionId: string; chosen: number | null; correct: number; isCorrect: boolean };
type Review = {
  id: string; title: string; score: number; total: number; attempted: number; percent: number;
  timeTakenSec: number; submittedAt: string; results: Result[]; questions: Q[];
};

const LETTERS = ["A", "B", "C", "D", "E"];

function AttemptReviewPageInner() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/attempts/${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Attempt not found");
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading review...</p>;

  const resultById = new Map(data.results.map((r) => [r.questionId, r]));
  const wrong = data.results.filter((r) => r.chosen !== null && !r.isCorrect).length;
  const skipped = data.total - data.attempted;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-semibold">{data.title}</h1>
          <p className="text-sm text-slate-600">
            Score <b>{data.score}/{data.total}</b> ({data.percent}%) | Correct {data.score} | Wrong {wrong} | Skipped {skipped} |
            Time {Math.floor(data.timeTakenSec / 60)}m {data.timeTakenSec % 60}s | {new Date(data.submittedAt).toLocaleString("en-IN")}
          </p>
        </div>
        <a href={`/api/pdf?attemptId=${data.id}`} className="rounded border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
          Download PDF (with answers)
        </a>
      </div>

      <ol className="space-y-5">
        {data.questions.map((q, i) => {
          const r = resultById.get(q.id);
          const status = !r || r.chosen === null ? "Skipped" : r.isCorrect ? "Correct" : "Wrong";
          const color = status === "Correct" ? "text-emerald-700" : status === "Wrong" ? "text-red-600" : "text-slate-500";
          return (
            <li key={q.id} className="rounded-xl bg-white p-5 text-slate-900 shadow-sm">
              <div className="mb-1 flex justify-between text-xs uppercase tracking-wide text-slate-500">
                <span>{q.topic} | {q.difficulty}</span>
                <span className={`font-semibold ${color}`}>{status}</span>
              </div>
              <p className="mb-3 text-base font-bold text-black">Q{i + 1}. {q.question}</p>
              {q.image && <img src={q.image} alt={`Figure for Q${i + 1}`} className="mb-3 w-full rounded border border-slate-200" />}
              {q.imageContinued && <img src={q.imageContinued} alt="" className="mb-3 w-full rounded border border-slate-200" />}
              <div className="space-y-1 text-sm">
                {q.options.map((opt, idx) => {
                  const isCorrect = idx === q.answer;
                  const isChosen = r?.chosen === idx;
                  return (
                    <div key={idx} className={`rounded px-3 py-1.5 ${isCorrect ? "bg-emerald-50 text-emerald-800" : isChosen ? "bg-red-50 text-red-700" : ""}`}>
                      {LETTERS[idx]}) {opt} {isCorrect && "(correct)"} {isChosen && !isCorrect && "(your answer)"}
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-sm"><b>Solution:</b> {q.solution}</p>
              {q.tricks && <p className="mt-1 text-sm text-blue-700"><b>Trick:</b> {q.tricks}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function AttemptReviewPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading...</p>}>
      <AttemptReviewPageInner />
    </Suspense>
  );
}

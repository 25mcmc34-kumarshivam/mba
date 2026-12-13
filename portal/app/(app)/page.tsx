"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Attempt = {
  id: string;
  title: string;
  score: number;
  total: number;
  percent: number;
  submittedAt: string;
};
type Stats = { total: number };

export default function DashboardPage() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [exam, setExam] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    // Show the last choice at once, then confirm with the server.
    const cached = localStorage.getItem("exam");
    if (cached === "CET" || cached === "CMAT") setExam(cached);
    fetch("/api/exam").then((r) => r.json()).then((d) => setExam(d.exam ?? null));
    fetch("/api/attempts").then((r) => r.json()).then(setAttempts);
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  // Instant: update the screen and cache at once, save the cookie in the background, then refresh the data for that exam.
  function chooseExam(next: "CET" | "CMAT") {
    setExam(next);
    localStorage.setItem("exam", next);
    window.dispatchEvent(new Event("exam-change"));
    fetch("/api/exam", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ exam: next }) })
      .then(() => {
        fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
        fetch("/api/attempts").then((r) => r.json()).then(setAttempts);
      });
  }

  if (exam === undefined) return <p className="text-slate-500">Loading...</p>;
  if (exam === null) {
    return (
      <div className="mx-auto max-w-xl space-y-6 pt-10 text-center">
        <h1 className="text-2xl font-semibold">Which exam are you preparing for?</h1>
        <div className="grid grid-cols-2 gap-4">
          <button onClick={() => chooseExam("CET")} className="rounded-xl bg-[var(--accent)] p-8 text-xl font-semibold text-white shadow hover:bg-[var(--accent-strong)]">
            MBA CET
            <span className="mt-1 block text-sm font-normal opacity-90">Maharashtra CET</span>
          </button>
          <button onClick={() => chooseExam("CMAT")} className="rounded-xl bg-emerald-600 p-8 text-xl font-semibold text-white shadow hover:bg-emerald-700">
            CMAT
            <span className="mt-1 block text-sm font-normal opacity-90">AICTE CMAT</span>
          </button>
        </div>
        <p className="text-sm text-slate-500">You can switch later from the top bar.</p>
      </div>
    );
  }

  const count = attempts?.length ?? 0;
  const avg = count ? Math.round((attempts!.reduce((s, a) => s + a.percent, 0) / count) * 10) / 10 : 0;
  const best = count ? Math.max(...attempts!.map((a) => a.percent)) : 0;
  const recent = attempts ? [...attempts].reverse().slice(0, 5) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-600">Exam:</span>
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-sm font-semibold">
          {(["CET", "CMAT"] as const).map((e) => (
            <button
              key={e}
              onClick={() => chooseExam(e)}
              className={`px-4 py-2 ${exam === e ? (e === "CMAT" ? "bg-emerald-600 text-white" : "bg-[var(--accent)] text-white") : "bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {e === "CET" ? "MBA CET" : "CMAT"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Dashboard <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-sm font-medium text-slate-600">{exam}</span></h1>
        <Link href="/practice" className={`rounded-lg px-4 py-2 font-semibold text-white shadow-sm ${exam === "CMAT" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-[var(--accent)] hover:bg-[var(--accent-strong)]"}`}>
          Start a new test
        </Link>
      </div>

      {exam === "CMAT" && (stats?.total ?? 0) === 0 && (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
          The CMAT question bank is being prepared. Practice and the question bank will fill up as CMAT papers are added.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card label="Tests taken" value={String(count)} accent={exam === "CMAT" ? "emerald" : "indigo"} />
        <Card label="Average score" value={`${avg}%`} accent={exam === "CMAT" ? "emerald" : "indigo"} />
        <Card label="Best score" value={`${best}%`} accent={exam === "CMAT" ? "emerald" : "indigo"} />
        <Card label={`Questions in ${exam} bank`} value={String(stats?.total ?? "...")} />
      </div>

      <section className="rounded-xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Recent tests</h2>
        {attempts === null ? (
          <p className="text-slate-500">Loading...</p>
        ) : recent.length === 0 ? (
          <p className="text-slate-500">No tests yet. Start one from the Practice page.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2">
                <Link href={`/attempts/${a.id}`} className="text-[var(--accent-text)] hover:underline">
                  {a.title}
                </Link>
                <span className="text-sm text-slate-600">
                  {a.score}/{a.total} ({a.percent}%) - {new Date(a.submittedAt).toLocaleDateString("en-IN")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Card({ label, value, accent = "indigo" }: { label: string; value: string; accent?: "indigo" | "emerald" }) {
  return (
    <div className={`rounded-xl border-t-4 bg-white p-5 shadow-sm ${accent === "emerald" ? "border-emerald-500" : "border-[var(--accent)]"}`}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${accent === "emerald" ? "text-emerald-700" : "text-[var(--accent-text)]"}`}>{value}</p>
    </div>
  );
}

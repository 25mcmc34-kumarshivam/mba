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

  useEffect(() => {
    fetch("/api/attempts").then((r) => r.json()).then(setAttempts);
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  const count = attempts?.length ?? 0;
  const avg = count ? Math.round((attempts!.reduce((s, a) => s + a.percent, 0) / count) * 10) / 10 : 0;
  const best = count ? Math.max(...attempts!.map((a) => a.percent)) : 0;
  const recent = attempts ? [...attempts].reverse().slice(0, 5) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <Link href="/practice" className="rounded bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">
          Start a new test
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card label="Tests taken" value={String(count)} />
        <Card label="Average score" value={`${avg}%`} />
        <Card label="Best score" value={`${best}%`} />
        <Card label="Questions in bank" value={String(stats?.total ?? "...")} />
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
                <Link href={`/attempts/${a.id}`} className="text-indigo-700 hover:underline">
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

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

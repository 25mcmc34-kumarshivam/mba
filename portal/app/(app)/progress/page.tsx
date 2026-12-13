"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Result = { topic: string; difficulty: string; chosen: number | null; isCorrect: boolean };
type Attempt = {
  id: string;
  title: string;
  mode: string;
  score: number;
  total: number;
  attempted: number;
  percent: number;
  timeTakenSec: number;
  submittedAt: string;
  results: Result[];
};

export default function ProgressPage() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    fetch("/api/attempts").then((r) => r.json()).then(setAttempts);
  }, []);

  // Overall numbers across every test.
  const overall = useMemo(() => {
    if (!attempts) return null;
    const tests = attempts.length;
    const questions = attempts.reduce((s, a) => s + a.total, 0);
    const correct = attempts.reduce((s, a) => s + a.score, 0);
    const attempted = attempts.reduce((s, a) => s + a.attempted, 0);
    return {
      tests,
      questions,
      correct,
      attempted,
      accuracy: attempted ? Math.round((correct / attempted) * 1000) / 10 : 0,
      overallPercent: questions ? Math.round((correct / questions) * 1000) / 10 : 0,
    };
  }, [attempts]);

  // Trend: score % per test, in order.
  const trend = useMemo(
    () => (attempts ?? []).map((a, i) => ({ test: i + 1, percent: a.percent, title: a.title })),
    [attempts],
  );

  // Accuracy by topic and by difficulty, summed over all tests.
  const byTopic = useMemo(() => aggregate(attempts, (r) => r.topic), [attempts]);
  const byDifficulty = useMemo(() => aggregate(attempts, (r) => r.difficulty), [attempts]);

  if (!attempts || !overall) return <p className="text-slate-500">Loading progress...</p>;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Progress</h1>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Overall</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Card label="Tests taken" value={overall.tests} />
          <Card label="Questions attempted" value={overall.attempted} />
          <Card label="Correct answers" value={overall.correct} />
          <Card label="Accuracy (attempted)" value={`${overall.accuracy}%`} />
        </div>

        <ChartCard title="Score trend (each test)">
          {trend.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="test" label={{ value: "Test number", position: "insideBottom", offset: -2 }} />
                <YAxis domain={[0, 100]} unit="%" />
                <Tooltip formatter={(v) => `${v}%`} labelFormatter={(l, p) => (p?.[0]?.payload?.title ?? `Test ${l}`)} />
                <Line type="monotone" dataKey="percent" name="Score" stroke="#4f46e5" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="grid gap-4 md:grid-cols-2">
          <ChartCard title="Accuracy by topic">
            {byTopic.length === 0 ? <Empty /> : <AccuracyBars data={byTopic} />}
          </ChartCard>
          <ChartCard title="Accuracy by difficulty">
            {byDifficulty.length === 0 ? <Empty /> : <AccuracyBars data={byDifficulty} />}
          </ChartCard>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Individual tests</h2>
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left">
              <tr>
                <th className="px-4 py-2">#</th>
                <th className="px-4 py-2">Test</th>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2 text-right">Score</th>
                <th className="px-4 py-2 text-right">%</th>
                <th className="px-4 py-2 text-right">Time</th>
                <th className="px-4 py-2">Review</th>
              </tr>
            </thead>
            <tbody>
              {[...attempts].reverse().map((a, i) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="px-4 py-2">{attempts.length - i}</td>
                  <td className="px-4 py-2">{a.title}</td>
                  <td className="px-4 py-2">{new Date(a.submittedAt).toLocaleString("en-IN")}</td>
                  <td className="px-4 py-2 text-right">{a.score}/{a.total}</td>
                  <td className="px-4 py-2 text-right font-semibold">{a.percent}%</td>
                  <td className="px-4 py-2 text-right">{Math.floor(a.timeTakenSec / 60)}m {a.timeTakenSec % 60}s</td>
                  <td className="px-4 py-2">
                    <Link href={`/attempts/${a.id}`} className="text-[var(--accent-text)] hover:underline">Open</Link>
                  </td>
                </tr>
              ))}
              {attempts.length === 0 && (
                <tr><td className="px-4 py-6 text-center text-slate-500" colSpan={7}>No tests yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

type Row = { name: string; correct: number; attempted: number; accuracy: number };

function aggregate(attempts: Attempt[] | null, key: (r: Result) => string): Row[] {
  if (!attempts) return [];
  const map = new Map<string, { correct: number; attempted: number }>();
  for (const a of attempts) {
    for (const r of a.results) {
      if (r.chosen === null) continue; // skipped questions are not counted as attempted
      const k = key(r);
      const entry = map.get(k) ?? { correct: 0, attempted: 0 };
      entry.attempted += 1;
      if (r.isCorrect) entry.correct += 1;
      map.set(k, entry);
    }
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v, accuracy: Math.round((v.correct / v.attempted) * 1000) / 10 }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function AccuracyBars({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 38)}>
      <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis type="number" domain={[0, 100]} unit="%" />
        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
        <Tooltip formatter={(v, n) => (n === "accuracy" ? `${v}%` : v)} />
        <Legend />
        <Bar dataKey="accuracy" name="Accuracy" fill="#4f46e5" />
      </BarChart>
    </ResponsiveContainer>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <h3 className="mb-3 font-medium">{title}</h3>
      {children}
    </div>
  );
}

function Card({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Empty() {
  return <p className="text-sm text-slate-500">No data yet. Complete a test to see graphs.</p>;
}

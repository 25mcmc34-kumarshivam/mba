"use client";

import { useEffect, useState } from "react";

type Stats = { total: number; byTopic: Record<string, { easy: number; moderate: number; difficult: number; total: number }> };

export default function QuestionBankPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/questions/stats").then((r) => r.json()).then(setStats);
  }, []);

  const topics = stats ? Object.keys(stats.byTopic).sort() : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Question bank</h1>
        <p className="text-sm text-slate-600">Total questions: <b>{stats?.total ?? "..."}</b></p>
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
              <th className="px-4 py-2">PDF</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((t) => {
              const row = stats!.byTopic[t];
              return (
                <tr key={t} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium">{t}</td>
                  <td className="px-4 py-2 text-right">{row.easy}</td>
                  <td className="px-4 py-2 text-right">{row.moderate}</td>
                  <td className="px-4 py-2 text-right">{row.difficult}</td>
                  <td className="px-4 py-2 text-right font-semibold">{row.total}</td>
                  <td className="px-4 py-2">
                    <a className="text-indigo-700 hover:underline" href={`/api/pdf?topics=${encodeURIComponent(t)}&limit=1000`}>
                      Download
                    </a>
                  </td>
                </tr>
              );
            })}
            {stats && topics.length === 0 && (
              <tr><td className="px-4 py-6 text-center text-slate-500" colSpan={6}>No questions yet. Run the import script.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

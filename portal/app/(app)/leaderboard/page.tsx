"use client";

import { useEffect, useState } from "react";

type Day = {
  studySec: number;
  portalSec: number;
  testSec: number;
  tests: { title: string; score: number; total: number; pct: number; timeTakenSec: number; submittedAt: string }[];
  sessions: { category: string; startedAt: string; endedAt: string | null; durationSec: number }[];
};
type Board = {
  date: string;
  people: Record<"Shivam" | "Minakshi", { day: Day; week: { studySec: number; tests: number; avgPct: number } }>;
};

const PERSON_STYLE: Record<string, { bar: string; ring: string; text: string }> = {
  Shivam: { bar: "bg-indigo-500", ring: "ring-indigo-300", text: "text-indigo-700" },
  Minakshi: { bar: "bg-rose-500", ring: "ring-rose-300", text: "text-rose-700" },
};

function dur(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m} min`;
}
function clock(iso: string | null) {
  if (!iso) return "running";
  return new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
}
function shift(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function LeaderboardPage() {
  const [date, setDate] = useState<string>("");
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = date ? `?date=${date}` : "";
    fetch(`/api/leaderboard${q}`).then(async (r) => {
      if (!r.ok) throw new Error("Could not load the leaderboard");
      return r.json();
    }).then((d: Board) => {
      setBoard(d);
      if (!date) setDate(d.date);
    }).catch((e) => setError(e.message));
  }, [date]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!board) return <p className="text-slate-500">Loading...</p>;

  const s = board.people.Shivam;
  const m = board.people.Minakshi;
  const weekLead = s.week.studySec === m.week.studySec ? "Level" : s.week.studySec > m.week.studySec ? "Shivam" : "Minakshi";
  const maxStudy = Math.max(s.week.studySec, m.week.studySec, 1);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Leaderboard</h1>
          <p className="text-slate-600">Shivam vs Minakshi: tests, study time and scores, day by day.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDate(shift(board.date, -1))} className="rounded border bg-white px-3 py-2 hover:bg-slate-50">Previous day</button>
          <input type="date" value={board.date} onChange={(e) => setDate(e.target.value)} className="rounded border px-3 py-2" />
          <button onClick={() => setDate(shift(board.date, 1))} className="rounded border bg-white px-3 py-2 hover:bg-slate-50">Next day</button>
        </div>
      </header>

      <section className="rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-rose-500 p-6 text-white shadow-lg">
        <p className="text-sm uppercase tracking-wide text-white/80">This week (last 7 days) · leader: {weekLead}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {(["Shivam", "Minakshi"] as const).map((p) => {
            const w = board.people[p].week;
            return (
              <div key={p} className="rounded-xl bg-white/15 p-4">
                <p className="text-lg font-semibold">{p}</p>
                <p className="mt-1 text-3xl font-bold">{dur(w.studySec)}</p>
                <p className="text-sm text-white/80">study time · {w.tests} tests · avg {w.avgPct}%</p>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/25">
                  <div className="h-full rounded-full bg-white" style={{ width: `${Math.round((w.studySec / maxStudy) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {(["Shivam", "Minakshi"] as const).map((p) => {
          const d = board.people[p].day;
          const st = PERSON_STYLE[p];
          const totalSec = d.studySec;
          return (
            <section key={p} className={`space-y-5 rounded-2xl bg-white p-6 shadow ring-2 ${st.ring}`}>
              <div className="flex items-center justify-between">
                <h2 className={`text-2xl font-bold ${st.text}`}>{p}</h2>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">{board.date}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Study today" value={dur(totalSec)} />
                <Stat label="Tests today" value={String(d.tests.length)} />
                <Stat label="On portal" value={dur(d.portalSec)} />
                <Stat label="Inside tests" value={dur(d.testSec)} />
              </div>

              <div>
                <p className="mb-2 font-semibold">Study sessions</p>
                {d.sessions.filter((x) => x.durationSec >= 60).length === 0 && <p className="text-sm text-slate-500">No study recorded on this day.</p>}
                <ul className="space-y-2">
                  {d.sessions.filter((x) => x.durationSec >= 60).map((x, i) => (
                    <li key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span>{clock(x.startedAt)} – {clock(x.endedAt)} · {x.category}</span>
                      <span className="font-semibold">{dur(x.durationSec)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-2 font-semibold">Tests today</p>
                {d.tests.length === 0 && <p className="text-sm text-slate-500">No test submitted on this day.</p>}
                <ul className="space-y-2">
                  {d.tests.map((t, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span className="min-w-0 truncate">{t.title}</span>
                      <span className="shrink-0 text-right">
                        <span className={`font-bold ${st.text}`}>{t.score}/{t.total}</span> · {t.pct}% · {dur(t.timeTakenSec)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";

type Day = { studySec: number; portalSec: number; testSec: number; tests: { pct: number }[] };
type Data = { days: string[]; stats: Record<"Shivam" | "Minakshi", Record<string, Day>> };

const COLORS = { Shivam: "#6366f1", Minakshi: "#f43f5e" } as const;
const PEOPLE = ["Shivam", "Minakshi"] as const;

function hours(sec: number) {
  return Math.round((sec / 3600) * 10) / 10;
}
function dur(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}
function label(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export default function StudyAnalyticsPage() {
  const [range, setRange] = useState<7 | 30>(7);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/study/analytics?range=${range}`).then(async (r) => {
      if (!r.ok) throw new Error("Could not load analytics");
      return r.json();
    }).then(setData).catch((e) => setError(e.message));
  }, [range]);

  const totals = useMemo(() => {
    if (!data) return null;
    return Object.fromEntries(
      PEOPLE.map((p) => {
        const list = data.days.map((k) => data.stats[p][k]).filter(Boolean);
        return [p, {
          study: list.reduce((s, d) => s + d.studySec, 0),
          portal: list.reduce((s, d) => s + d.portalSec, 0),
          test: list.reduce((s, d) => s + d.testSec, 0),
          daysStudied: list.filter((d) => d.studySec > 0).length,
          tests: list.reduce((s, d) => s + d.tests.length, 0),
        }];
      }),
    ) as Record<"Shivam" | "Minakshi", { study: number; portal: number; test: number; daysStudied: number; tests: number }>;
  }, [data]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data || !totals) return <p className="text-slate-500">Loading charts...</p>;

  const W = 720, H = 260, P = 36;
  const maxMin = Math.max(60, ...data.days.flatMap((k) => PEOPLE.map((p) => (data.stats[p][k]?.studySec ?? 0) / 60)));
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, data.days.length - 1);
  const y = (v: number) => H - P - (v / maxMin) * (H - 2 * P);
  const groupW = (W - 2 * P) / data.days.length;
  const barW = groupW * 0.35;

  // Cumulative study hours per person, for the running-total line.
  const cumulative = (p: (typeof PEOPLE)[number]) => {
    let acc = 0;
    return data.days.map((k) => (acc += data.stats[p][k]?.studySec ?? 0) / 3600);
  };
  const maxCum = Math.max(1, ...PEOPLE.flatMap((p) => cumulative(p)));
  const cy = (v: number) => H - P - (v / maxCum) * (H - 2 * P);

  const leader = totals.Shivam.study === totals.Minakshi.study ? "Level" : totals.Shivam.study > totals.Minakshi.study ? "Shivam" : "Minakshi";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Study analytics</h1>
          <p className="text-slate-600">Who studies more, day by day, week and month.</p>
        </div>
        <div className="flex gap-2">
          {([7, 30] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)} className={`rounded-full px-4 py-2 text-sm font-semibold ${range === r ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
              {r === 7 ? "Last 7 days" : "Last 30 days"}
            </button>
          ))}
        </div>
      </header>

      <section className="rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-900 p-6 text-white shadow-lg">
        <p className="text-sm uppercase tracking-wide text-white/70">Who studies more · leader: {leader}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {PEOPLE.map((p) => (
            <div key={p} className="rounded-xl bg-white/10 p-5">
              <p className="text-lg font-semibold" style={{ color: COLORS[p] }}>{p}</p>
              <p className="mt-1 text-4xl font-bold">{dur(totals[p].study)}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                <div><p className="text-white/60">Days studied</p><p className="font-bold">{totals[p].daysStudied}</p></div>
                <div><p className="text-white/60">Tests</p><p className="font-bold">{totals[p].tests}</p></div>
                <div><p className="text-white/60">Portal</p><p className="font-bold">{dur(totals[p].portal)}</p></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Card title="Daily study time (hours)">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line x1={P} x2={W - P} y1={P + f * (H - 2 * P)} y2={P + f * (H - 2 * P)} stroke="#e2e8f0" />
              <text x={P - 6} y={P + f * (H - 2 * P) + 4} fontSize="10" textAnchor="end" fill="#64748b">{Math.round(maxMin * (1 - f) / 6) / 10}h</text>
            </g>
          ))}
          {data.days.map((k, i) =>
            PEOPLE.map((p, j) => {
              const v = (data.stats[p][k]?.studySec ?? 0) / 60;
              const bx = P + i * groupW + groupW / 2 - barW - 2 + j * (barW + 4);
              return <rect key={`${k}-${p}`} x={bx} y={y(v)} width={barW} height={Math.max(0, H - P - y(v))} rx="3" fill={COLORS[p]}>
                <title>{`${p} · ${label(k)} · ${dur(v * 60)}`}</title>
              </rect>;
            }),
          )}
          {data.days.filter((_, i) => data.days.length <= 10 || i % 5 === 0).map((k) => (
            <text key={k} x={P + data.days.indexOf(k) * groupW + groupW / 2} y={H - 10} fontSize="10" textAnchor="middle" fill="#64748b">{label(k)}</text>
          ))}
        </svg>
        <Legend />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Running total (hours)">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
            {PEOPLE.map((p) => (
              <polyline
                key={p}
                fill="none"
                stroke={COLORS[p]}
                strokeWidth="3"
                strokeLinejoin="round"
                points={cumulative(p).map((v, i) => `${x(i)},${cy(v)}`).join(" ")}
              />
            ))}
            {PEOPLE.map((p) => cumulative(p).map((v, i) => (
              <circle key={`${p}-${i}`} cx={x(i)} cy={cy(v)} r="3" fill={COLORS[p]}><title>{`${p} · ${label(data.days[i])} · ${hours(v * 3600)}h total`}</title></circle>
            )))}
            {data.days.filter((_, i) => data.days.length <= 10 || i % 5 === 0).map((k) => (
              <text key={k} x={x(data.days.indexOf(k))} y={H - 10} fontSize="10" textAnchor="middle" fill="#64748b">{label(k)}</text>
            ))}
          </svg>
          <Legend />
        </Card>

        <Card title="Where the time went (hours)">
          <div className="space-y-5">
            {PEOPLE.map((p) => {
              const total = Math.max(1, totals[p].study);
              const portalOnly = Math.max(0, totals[p].portal - totals[p].test);
              const other = Math.max(0, totals[p].study - portalOnly - totals[p].test);
              const parts = [
                { label: "Study timer", v: totals[p].study, c: COLORS[p] },
                { label: "Portal", v: portalOnly, c: "#94a3b8" },
                { label: "Inside tests", v: totals[p].test, c: "#10b981" },
              ];
              return (
                <div key={p}>
                  <div className="mb-1 flex justify-between text-sm"><span className="font-semibold" style={{ color: COLORS[p] }}>{p}</span><span>{hours(totals[p].study)}h study · {hours(totals[p].portal)}h portal</span></div>
                  <div className="flex h-5 overflow-hidden rounded-full bg-slate-100">
                    <div style={{ width: `${(totals[p].study / total) * 100}%`, background: COLORS[p] }} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{parts.map((x) => `${x.label}: ${hours(x.v * 3600)}h`).join(" · ")}{other ? "" : ""}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card title="Average test score by day (%)">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {PEOPLE.map((p) => {
            const pts = data.days.map((k, i) => {
              const t = data.stats[p][k]?.tests ?? [];
              return t.length ? { x: x(i), y: H - P - (Math.round(t.reduce((s, q) => s + q.pct, 0) / t.length) / 100) * (H - 2 * P), v: Math.round(t.reduce((s, q) => s + q.pct, 0) / t.length) } : null;
            }).filter(Boolean) as { x: number; y: number; v: number }[];
            return (
              <g key={p}>
                {pts.length > 1 && <polyline fill="none" stroke={COLORS[p]} strokeWidth="3" points={pts.map((q) => `${q.x},${q.y}`).join(" ")} />}
                {pts.map((q, i) => <circle key={i} cx={q.x} cy={q.y} r="4" fill={COLORS[p]}><title>{`${p} · ${q.v}%`}</title></circle>)}
              </g>
            );
          })}
          {[0, 50, 100].map((v) => (
            <text key={v} x={P - 6} y={H - P - (v / 100) * (H - 2 * P) + 4} fontSize="10" textAnchor="end" fill="#64748b">{v}%</text>
          ))}
        </svg>
        <Legend />
      </Card>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex gap-4 text-sm">
      {PEOPLE.map((p) => (
        <span key={p} className="inline-flex items-center gap-2"><span className="inline-block h-3 w-3 rounded" style={{ background: COLORS[p] }} />{p}</span>
      ))}
    </div>
  );
}

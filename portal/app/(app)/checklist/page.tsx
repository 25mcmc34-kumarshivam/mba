"use client";

import { useEffect, useMemo, useState } from "react";

type Item = { key: string; label: string; count: number; source: string };
type Topic = { topic: string; total: number; items: Item[] };
type Subject = { subject: string; topics: Topic[] };
type Data = { me: string; subjects: Subject[]; mine: string[]; pct: Record<string, number>; totalItems: number };

// Each item key is unique per subject and topic, so ticks are stored per chapter and per paper or set.
const itemId = (subject: string, topic: string, key: string) => `${subject}|${topic}|${key}`;

export default function ChecklistPage() {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<string>("");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/checklist").then(async (r) => {
      if (!r.ok) throw new Error("Could not load the checklist");
      return r.json();
    }).then((d: Data) => {
      setData(d);
      setTicked(new Set(d.mine));
      setTab((t) => t || d.subjects[0]?.subject || "");
    }).catch((e) => setError(e.message));
  }, []);

  async function toggle(id: string, done: boolean) {
    setTicked((s) => {
      const n = new Set(s);
      if (done) n.add(id); else n.delete(id);
      return n;
    });
    const r = await fetch("/api/checklist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId: id, done }) });
    if (!r.ok) setError((await r.json().catch(() => ({}))).error ?? "Could not save");
  }

  const current = useMemo(() => data?.subjects.find((s) => s.subject === tab), [data, tab]);

  if (error && !data) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading checklist...</p>;
  const partner = data.me === "Shivam" ? "Minakshi" : "Shivam";
  const myPct = data.totalItems ? Math.round((ticked.size / data.totalItems) * 100) : 0;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Syllabus checklist</h1>
        <p className="text-slate-600">Tick every chapter, and the paper or set you have practised. Chapters come from the question bank.</p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <Progress name={`${data.me} (you)`} pct={myPct} color="bg-emerald-500" />
        <Progress name={partner} pct={data.pct[partner] ?? 0} color="bg-indigo-500" />
      </section>

      <div className="flex flex-wrap gap-2">
        {data.subjects.map((s) => (
          <button key={s.subject} onClick={() => setTab(s.subject)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === s.subject ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
            {s.subject}
          </button>
        ))}
      </div>

      {current && (
        <div className="grid gap-4 lg:grid-cols-2">
          {current.topics.map((t) => {
            const ids = t.items.map((i) => itemId(current.subject, t.topic, i.key));
            const done = ids.filter((id) => ticked.has(id)).length;
            return (
              <details key={t.topic} className="rounded-2xl bg-white p-5 shadow" open={done < ids.length}>
                <summary className="cursor-pointer list-none">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{t.topic}</p>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${done === ids.length && ids.length ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {done}/{ids.length} done
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{t.total} questions in the bank</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: ids.length ? `${(done / ids.length) * 100}%` : "0%" }} />
                  </div>
                </summary>
                <ul className="mt-4 space-y-2">
                  {t.items.map((i) => {
                    const id = itemId(current.subject, t.topic, i.key);
                    return (
                      <li key={id}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                          <input type="checkbox" checked={ticked.has(id)} onChange={(e) => toggle(id, e.target.checked)} className="mt-1 h-4 w-4 accent-emerald-600" />
                          <span className={`text-sm ${ticked.has(id) ? "text-slate-400 line-through" : "text-slate-800"}`}>
                            {i.label} <span className="text-slate-500">· {i.count} questions</span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function Progress({ name, pct, color }: { name: string; pct: number; color: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow">
      <div className="flex items-center justify-between">
        <p className="font-semibold">{name}</p>
        <p className="text-2xl font-bold">{pct}%</p>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

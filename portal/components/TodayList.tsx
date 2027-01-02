"use client";

import { useCallback, useEffect, useState } from "react";

type Task = { id: string; person: string; text: string; done: boolean; dateKey: string; carriedFrom: string | null };
type Data = { me: string; date: string; today: Record<"Shivam" | "Minakshi", Task[]>; backlog: Task[] };

// Today's list: write it, tick each item, see what is left from earlier days, and see the partner's list.
// compact = the small version inside the floating timer card.
export default function TodayList({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/todos").then(async (r) => {
      if (!r.ok) throw new Error("Could not load today's list");
      return r.json();
    }).then(setData).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function call(url: string, init?: RequestInit) {
    const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    if (!r.ok) setError((await r.json().catch(() => ({}))).error ?? "Something went wrong");
    load();
  }

  if (error && !data) return <p className="text-sm text-red-300">{error}</p>;
  if (!data) return <p className="text-sm text-slate-400">Loading...</p>;

  const mine = data.me === "Shivam" || data.me === "Minakshi" ? data.today[data.me] : [];
  const partner = data.me === "Shivam" ? "Minakshi" : "Shivam";
  const doneCount = mine.filter((t) => t.done).length;
  const allDone = mine.length > 0 && doneCount === mine.length;
  const dark = compact;
  const box = dark ? "text-white" : "text-slate-900";
  const row = dark ? "bg-white/5" : "bg-slate-50";
  const muted = dark ? "text-slate-400" : "text-slate-500";

  return (
    <div className={`space-y-3 ${box}`}>
      {allDone && <p className="rounded-lg bg-emerald-500/20 px-3 py-2 text-sm font-semibold text-emerald-300">Ohho, today's target finished! 🎉</p>}

      <div className="flex items-center justify-between text-xs">
        <span className={muted}>{data.date}</span>
        <span className={muted}>{doneCount} of {mine.length} done</span>
      </div>
      <div className={`h-2 overflow-hidden rounded-full ${dark ? "bg-white/10" : "bg-slate-100"}`}>
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: mine.length ? `${(doneCount / mine.length) * 100}%` : "0%" }} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { call("/api/todos", { method: "POST", body: JSON.stringify({ text }) }); setText(""); } }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. English: 1 hour lecture"
          className={`min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-sm ${dark ? "border-white/20 bg-slate-800 text-white placeholder:text-slate-500" : "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400"}`} />
        <button className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${dark ? "bg-white text-slate-900" : "bg-slate-900 text-white"}`}>Add</button>
      </form>

      <ul className={`space-y-1.5 ${compact ? "max-h-56 overflow-y-auto pr-1" : ""}`}>
        {mine.length === 0 && <li className={`text-xs ${muted}`}>Nothing written yet for today.</li>}
        {mine.map((t) => (
          <li key={t.id} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${row}`}>
            <input type="checkbox" checked={t.done} onChange={(e) => call(`/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ done: e.target.checked }) })} className="h-4 w-4 shrink-0 accent-emerald-500" />
            <span className={`flex-1 text-sm ${t.done ? `${muted} line-through` : ""}`}>
              {t.text}
              {t.carriedFrom && <span className="ml-1 text-[10px] text-amber-400">from {t.carriedFrom}</span>}
            </span>
            <button onClick={() => call(`/api/todos/${t.id}`, { method: "DELETE" })} className={`text-xs ${muted} hover:text-rose-400`}>✕</button>
          </li>
        ))}
      </ul>

      {data.backlog.length > 0 && (
        <div className="space-y-1.5">
          <p className={`text-xs font-semibold ${muted}`}>Backlog 😢 (not finished earlier)</p>
          <ul className="space-y-1.5">
            {data.backlog.map((t) => (
              <li key={t.id} className={`flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 opacity-60 ${row}`}>
                <span className={`flex-1 text-sm ${muted}`}>😢 {t.text} <span className="text-[10px]">({t.dateKey})</span></span>
                <button onClick={() => call(`/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ action: "carry" }) })} className={`rounded border px-2 py-0.5 text-[11px] ${dark ? "border-white/20" : ""}`}>Do today</button>
                <button onClick={() => call(`/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ action: "drop" }) })} className={`rounded border px-2 py-0.5 text-[11px] ${dark ? "border-white/20" : ""}`}>Drop</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-1.5">
        <p className={`text-xs font-semibold ${muted}`}>{partner}'s list today (view only)</p>
        <ul className="space-y-1">
          {data.today[partner].length === 0 && <li className={`text-xs ${muted}`}>Nothing written yet.</li>}
          {data.today[partner].map((t) => (
            <li key={t.id} className={`flex items-center gap-2 text-sm ${t.done ? muted : ""}`}>
              <span>{t.done ? "✅" : "⬜"}</span>
              <span className={t.done ? "line-through" : ""}>{t.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}

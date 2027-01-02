"use client";

import { useCallback, useEffect, useState } from "react";

type Task = { id: string; person: string; text: string; done: boolean; dateKey: string; carriedFrom: string | null };
type Data = { me: string; date: string; today: Record<"Shivam" | "Minakshi", Task[]>; backlog: Task[] };

export default function TodayPage() {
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

  if (error && !data) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading...</p>;

  const mine = data.me === "Shivam" || data.me === "Minakshi" ? data.today[data.me] : [];
  const partner = data.me === "Shivam" ? "Minakshi" : "Shivam";
  const doneCount = mine.filter((t) => t.done).length;
  const allDone = mine.length > 0 && doneCount === mine.length;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Today's target</h1>
        <p className="text-slate-600">{data.date} · write your list, tick each item when it is done.</p>
      </header>

      {allDone && (
        <div className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 p-5 text-white shadow-lg">
          <p className="text-2xl font-bold">Ohho, you finished today's target! 🎉</p>
          <p className="text-white/90">All {mine.length} items are ticked. Keep it going tomorrow.</p>
        </div>
      )}

      <section className="space-y-4 rounded-2xl bg-white p-6 shadow">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">My list</h2>
          <span className="text-sm text-slate-600">{doneCount} of {mine.length} done</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: mine.length ? `${(doneCount / mine.length) * 100}%` : "0%" }} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { call("/api/todos", { method: "POST", body: JSON.stringify({ text }) }); setText(""); } }} className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. English: 1 hour lecture" className="flex-1 rounded-lg border px-3 py-2 text-slate-900" />
          <button className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">Add</button>
        </form>

        <ul className="space-y-2">
          {mine.length === 0 && <li className="text-sm text-slate-500">Nothing written yet for today.</li>}
          {mine.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <input type="checkbox" checked={t.done} onChange={(e) => call(`/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ done: e.target.checked }) })} className="h-5 w-5 accent-emerald-600" />
              <span className={`flex-1 ${t.done ? "text-slate-400 line-through" : "text-slate-900"}`}>
                {t.text}
                {t.carriedFrom && <span className="ml-2 text-xs text-amber-600">carried from {t.carriedFrom}</span>}
              </span>
              <button onClick={() => call(`/api/todos/${t.id}`, { method: "DELETE" })} className="text-xs text-slate-400 hover:text-rose-600">remove</button>
            </li>
          ))}
        </ul>
      </section>

      {data.backlog.length > 0 && (
        <section className="space-y-3 rounded-2xl bg-white/60 p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold text-slate-500">Backlog from earlier days 😢</h2>
          <p className="text-sm text-slate-500">Not finished yet. Move it to today, or drop it.</p>
          <ul className="space-y-2">
            {data.backlog.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-100/70 px-3 py-2 opacity-70">
                <span className="flex-1 text-slate-500">😢 {t.text} <span className="text-xs">({t.dateKey})</span></span>
                <button onClick={() => call(`/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ action: "carry" }) })} className="rounded border px-2 py-1 text-xs hover:bg-white">Do it today</button>
                <button onClick={() => call(`/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ action: "drop" }) })} className="rounded border px-2 py-1 text-xs text-slate-500 hover:bg-white">Drop</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-6 shadow">
        <h2 className="text-lg font-semibold">{partner}'s list today (view only)</h2>
        <ul className="space-y-2">
          {data.today[partner].length === 0 && <li className="text-sm text-slate-500">Nothing written yet.</li>}
          {data.today[partner].map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className={`text-lg ${t.done ? "" : "opacity-40"}`}>{t.done ? "✅" : "⬜"}</span>
              <span className={t.done ? "text-slate-400 line-through" : "text-slate-900"}>{t.text}</span>
            </li>
          ))}
        </ul>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

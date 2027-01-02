"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import TodayList from "@/components/TodayList";

const CATEGORIES = ["Self-study", "Lecture", "Doubt solving"];

// Document Picture-in-Picture: a small always-on-top window (Chrome and Edge).
type PipApi = { requestWindow: (o: { width: number; height: number }) => Promise<Window> };
const pipApi = (): PipApi | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture);

function fmt(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

type Pos = { x: number; y: number };

// Floating study timer on every page. It can be dragged anywhere, minimised to a pill, and popped out.
// Time tracking: portal time and test time, sent every 30 seconds while the tab is visible.
export default function StudyTimer() {
  const pathname = usePathname();
  const [open, setOpen] = useState<{ startedAt: string; category: string } | null>(null);
  const [now, setNow] = useState(0);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [minimised, setMinimised] = useState(false);
  const [tab, setTab] = useState<"timer" | "list">("timer");
  const [pip, setPip] = useState<Window | null>(null);
  const [pipOk, setPipOk] = useState(false);
  const lastTrack = useRef<number>(0);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const stopRef = useRef<() => void>(() => {});
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);

  // Restore the saved position and minimised state; load a timer that is already running.
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("timerPos") || "null");
      if (p && typeof p.x === "number") setPos(p);
      setMinimised(localStorage.getItem("timerMin") === "1");
    } catch {
      /* ignore a bad saved value */
    }
    setPipOk(Boolean(pipApi()));
    lastTrack.current = Date.now();
    fetch("/api/study/state").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.open) {
        setOpen(d.open);
        setCategory(d.open.category);
      }
    });
  }, []);

  // Clock tick and heartbeat while the timer runs.
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const beat = setInterval(() => fetch("/api/study/beat", { method: "POST" }), 30_000);
    return () => {
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [open]);

  // Portal and test time.
  useEffect(() => {
    const send = () => {
      const seconds = Math.round((Date.now() - lastTrack.current) / 1000);
      lastTrack.current = Date.now();
      if (document.visibilityState !== "visible" || seconds <= 0) return;
      const area = pathRef.current?.startsWith("/test") ? "test" : "portal";
      fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ area, seconds: Math.min(seconds, 60) }) });
    };
    const id = setInterval(send, 30_000);
    document.addEventListener("visibilitychange", send);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", send);
      send();
    };
  }, []);

  // Floating window: keep its time in step; close it when the timer stops.
  useEffect(() => {
    if (!pip) return;
    if (!open) {
      pip.close();
      setPip(null);
      return;
    }
    const doc = pip.document;
    doc.body.innerHTML = `
      <div style="font-family:system-ui,sans-serif;color:#fff;background:#0f172a;height:100vh;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px">
        <div id="lab" style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#cbd5e1"></div>
        <div id="t" style="font-size:44px;font-weight:700;font-variant-numeric:tabular-nums"></div>
        <button id="s" style="background:#f43f5e;color:#fff;border:0;border-radius:10px;padding:8px 18px;font-weight:600;cursor:pointer">Stop and save</button>
      </div>`;
    const lab = doc.getElementById("lab");
    const t = doc.getElementById("t");
    doc.getElementById("s")?.addEventListener("click", () => stopRef.current());
    if (lab) lab.textContent = open.category;
    const paint = () => {
      const sec = Math.max(0, Math.floor((Date.now() - new Date(open.startedAt).getTime()) / 1000));
      if (t) t.textContent = fmt(sec);
    };
    paint();
    const id = setInterval(paint, 1000);
    const onClosed = () => setPip(null);
    pip.addEventListener("pagehide", onClosed);
    return () => {
      clearInterval(id);
      pip.removeEventListener("pagehide", onClosed);
    };
  }, [pip, open]);

  async function popOut() {
    const api = pipApi();
    if (!api) return;
    setPip(await api.requestWindow({ width: 300, height: 200 }));
  }

  async function start() {
    setBusy(true);
    setNow(Date.now());
    const r = await fetch("/api/study/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category }) });
    const d = await r.json();
    if (r.ok) setOpen({ startedAt: d.startedAt, category: d.category });
    setBusy(false);
  }

  async function stop() {
    if (pip) {
      pip.close();
      setPip(null);
    }
    setBusy(true);
    await fetch("/api/study/stop", { method: "POST" });
    setOpen(null);
    setBusy(false);
  }
  stopRef.current = () => stop();

  // Drag by the header. The position is kept on screen and remembered between visits.
  function onDown(e: React.PointerEvent) {
    const rect = card.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    if (!drag.current || !card.current) return;
    const w = card.current.offsetWidth;
    const h = card.current.offsetHeight;
    const x = Math.max(0, Math.min(window.innerWidth - w, e.clientX - drag.current.dx));
    const y = Math.max(0, Math.min(window.innerHeight - h, e.clientY - drag.current.dy));
    setPos({ x, y });
    localStorage.setItem("timerPos", JSON.stringify({ x, y }));
  }
  function onUp() {
    drag.current = null;
  }
  function toggleMin() {
    setMinimised((m) => {
      localStorage.setItem("timerMin", m ? "0" : "1");
      return !m;
    });
  }

  const elapsed = open ? Math.max(0, Math.floor((now - new Date(open.startedAt).getTime()) / 1000)) : 0;
  const place = pos ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto" } : undefined;

  if (minimised) {
    return (
      <div ref={card} style={place} className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-slate-900 py-2 pl-3 pr-2 text-white shadow-2xl">
        <span onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} className="cursor-move select-none text-slate-400">⠿</span>
        <span className="font-mono text-sm font-bold tabular-nums">{open ? fmt(elapsed) : "Timer"}</span>
        <button onClick={toggleMin} aria-label="Maximise timer" className="rounded-full bg-white/10 px-2 py-0.5 text-sm hover:bg-white/20">▢</button>
      </div>
    );
  }

  return (
    <div ref={card} style={place} className={`fixed bottom-4 right-4 z-40 rounded-2xl bg-slate-900 p-4 text-white shadow-2xl ${tab === "list" ? "w-80" : "w-64"}`}>
      <div className="flex items-center justify-between gap-2">
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} className="flex min-w-0 flex-1 cursor-move select-none items-center gap-2" title="Drag to move">
          <span className="text-slate-400">⠿</span>
          <p className="truncate text-xs uppercase tracking-wide text-slate-300">{open ? open.category : "Study timer"}</p>
          {open && <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />}
        </div>
        <button onClick={toggleMin} aria-label="Minimise timer" className="rounded bg-white/10 px-2 py-0.5 text-sm hover:bg-white/20">–</button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-white/5 p-1 text-xs font-semibold">
        <button onClick={() => setTab("timer")} className={`rounded-md py-1 ${tab === "timer" ? "bg-white text-slate-900" : "text-slate-300"}`}>⏱ Timer</button>
        <button onClick={() => setTab("list")} className={`rounded-md py-1 ${tab === "list" ? "bg-white text-slate-900" : "text-slate-300"}`}>📋 Today's list</button>
      </div>
      {tab === "list" ? (
        <div className="mt-3"><TodayList compact /></div>
      ) : (
      <>
      <p className="mt-2 font-mono text-4xl font-bold tabular-nums">{fmt(elapsed)}</p>
      {!open && (
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-2 w-full rounded bg-slate-800 px-2 py-1 text-sm">
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      )}
      <div className="mt-3 flex gap-2">
        {!open ? (
          <button onClick={start} disabled={busy} className="flex-1 rounded-lg bg-emerald-500 px-3 py-2 font-semibold hover:bg-emerald-600 disabled:opacity-50">Start</button>
        ) : (
          <button onClick={stop} disabled={busy} className="flex-1 rounded-lg bg-rose-500 px-3 py-2 font-semibold hover:bg-rose-600 disabled:opacity-50">Stop and save</button>
        )}
      </div>
      {open && pipOk && !pip && (
        <button onClick={popOut} className="mt-2 w-full rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10">Pop out (float over other windows)</button>
      )}
      {pip && <p className="mt-2 text-center text-xs text-emerald-300">Floating timer is open</p>}
      </>
      )}
    </div>
  );
}

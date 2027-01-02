"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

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

// Floating study timer on every page, plus time tracking: portal time and test time, every 30 seconds while the tab is visible.
export default function StudyTimer() {
  const pathname = usePathname();
  const [open, setOpen] = useState<{ startedAt: string; category: string } | null>(null);
  const [now, setNow] = useState(0);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [busy, setBusy] = useState(false);
  const lastTrack = useRef<number>(0);
  const [pip, setPip] = useState<Window | null>(null);
  const [pipOk, setPipOk] = useState(false);
  const stopRef = useRef<() => void>(() => {});
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  // Load any timer that is already running (e.g. started before a refresh).
  useEffect(() => {
    setPipOk(Boolean(pipApi()));
  }, []);

  // Keep the floating window's time in step with the running timer; close it when the timer stops.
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
    const btn = doc.getElementById("s");
    if (lab) lab.textContent = open.category;
    btn?.addEventListener("click", () => stopRef.current());
    const paint = () => {
      const sec = Math.max(0, Math.floor((Date.now() - new Date(open.startedAt).getTime()) / 1000));
      const h = Math.floor(sec / 3600), m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0"), ss = String(sec % 60).padStart(2, "0");
      if (t) t.textContent = h > 0 ? `${h}:${m}:${ss}` : `${m}:${ss}`;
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
    const w = await api.requestWindow({ width: 300, height: 200 });
    setPip(w);
  }

  useEffect(() => {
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
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const beat = setInterval(() => fetch("/api/study/beat", { method: "POST" }), 30_000);
    return () => {
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [open]);

  // Portal and test time: add up visible time and send it every 30 seconds.
  useEffect(() => {
    const send = () => {
      const seconds = Math.round((Date.now() - lastTrack.current) / 1000);
      lastTrack.current = Date.now();
      if (document.visibilityState !== "visible" || seconds <= 0) return;
      const area = pathRef.current?.startsWith("/test") ? "test" : "portal";
      fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ area, seconds: Math.min(seconds, 60) }) });
    };
    const id = setInterval(send, 30_000);
    const onHide = () => send();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      send();
    };
  }, []);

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
  const elapsed = open ? Math.max(0, Math.floor((now - new Date(open.startedAt).getTime()) / 1000)) : 0;

  return (
    <div className="fixed bottom-4 right-4 z-40 w-64 rounded-2xl bg-slate-900 p-4 text-white shadow-2xl">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-slate-300">{open ? open.category : "Study timer"}</p>
        {open && <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />}
      </div>
      <p className="mt-1 font-mono text-4xl font-bold tabular-nums">{fmt(elapsed)}</p>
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
        <button onClick={popOut} className="mt-2 w-full rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10">
          Pop out (float over other windows)
        </button>
      )}
      {pip && <p className="mt-2 text-center text-xs text-emerald-300">Floating timer is open</p>}
    </div>
  );
}

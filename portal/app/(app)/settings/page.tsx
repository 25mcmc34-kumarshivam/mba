"use client";

import { useState } from "react";

export default function SettingsPage() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (next !== confirm) return setMessage({ ok: false, text: "The new passwords do not match" });
    setBusy(true);
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current, next }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMessage({ ok: false, text: data.error ?? "Could not change password" });
    setCurrent("");
    setNext("");
    setConfirm("");
    setMessage({ ok: true, text: "Password changed. Use the new one next time you sign in." });
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">Change password</h1>
      <form onSubmit={onSubmit} className="space-y-3 rounded-xl bg-white p-6 shadow-sm">
        <input className="w-full rounded border border-slate-300 px-3 py-2" type="password" placeholder="Current password"
          autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <input className="w-full rounded border border-slate-300 px-3 py-2" type="password" placeholder="New password (6+ characters)"
          autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        <input className="w-full rounded border border-slate-300 px-3 py-2" type="password" placeholder="Confirm new password"
          autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        {message && <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>}
        <button disabled={busy} className="rounded bg-[var(--accent)] px-4 py-2 font-medium text-white disabled:opacity-60">
          {busy ? "Saving..." : "Change password"}
        </button>
      </form>
    </div>
  );
}

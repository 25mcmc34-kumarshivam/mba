"use client";

import { useEffect, useState } from "react";

type User = { id: string; name: string; email?: string; mobile?: string; role: string };

export default function AdminPage() {
  const [me, setMe] = useState<{ role: string } | null>(null);
  const [users, setUsers] = useState<User[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ id: string; ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).then(setMe);
    fetch("/api/admin/users").then((r) => (r.ok ? r.json() : [])).then(setUsers);
  }, []);

  async function reset(userId: string) {
    const password = drafts[userId] ?? "";
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setNotice({ id: userId, ok: false, text: data.error ?? "Failed" });
    setDrafts((d) => ({ ...d, [userId]: "" }));
    setNotice({ id: userId, ok: true, text: "Password changed" });
  }

  if (me && me.role !== "admin") return <p className="text-slate-600">Only the admin can open this page.</p>;
  if (!users) return <p className="text-slate-500">Loading...</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Admin: accounts</h1>
      <p className="text-sm text-slate-600">Reset a password here. The person then signs in with the new one.</p>
      <div className="space-y-4">
        {users.map((u) => (
          <div key={u.id} className="rounded-xl bg-white p-5 shadow-sm">
            <p className="font-medium">{u.name} <span className="text-sm text-slate-500">({u.role})</span></p>
            <p className="text-sm text-slate-600">Login: {u.email || u.mobile}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input className="rounded border border-slate-300 px-3 py-2" type="text" placeholder="New password (6+ characters)"
                value={drafts[u.id] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [u.id]: e.target.value }))} />
              <button onClick={() => reset(u.id)} className="rounded bg-[var(--accent)] px-4 py-2 text-white">Reset password</button>
            </div>
            {notice?.id === u.id && (
              <p className={`mt-2 text-sm ${notice.ok ? "text-emerald-700" : "text-red-600"}`}>{notice.text}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

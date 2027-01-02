"use client";

import { useEffect, useState } from "react";

type Profile = {
  name: string;
  role: string;
  person: string;
  avatar: string | null;
  email: string | null;
  mobile: string | null;
  notifications: boolean;
  canChangeNotifications: boolean;
};

export default function ProfilePage() {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profile").then(async (r) => {
      if (!r.ok) throw new Error("Could not load your profile");
      return r.json();
    }).then(setP).catch((e) => setError(e.message));
  }, []);

  async function setNotifications(on: boolean) {
    const r = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notifications: on }) });
    if (!r.ok) return setError((await r.json().catch(() => ({}))).error ?? "Could not save");
    setP((x) => (x ? { ...x, notifications: on } : x));
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!p) return <p className="text-slate-500">Loading...</p>;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center shadow">
        {p.avatar ? (
          <img src={p.avatar} alt={p.name} className="h-40 w-40 rounded-full object-cover ring-4 ring-indigo-200" />
        ) : (
          <div className="flex h-40 w-40 items-center justify-center rounded-full bg-slate-200 text-4xl font-bold text-slate-500">{p.name.slice(0, 1)}</div>
        )}
        <div>
          <h1 className="text-2xl font-bold">{p.person}</h1>
          <p className="text-sm text-slate-500">{p.role === "admin" ? "Admin" : "Student"}</p>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-6 shadow">
        <h2 className="font-semibold">Contact</h2>
        <Row label="Email" value={p.email ?? "Not added"} />
        <Row label="Mobile" value={p.mobile ?? "Not added"} />
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-6 shadow">
        <h2 className="font-semibold">Notifications</h2>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Message alerts</p>
            <p className="text-sm text-slate-500">Pop-up and sound when {p.person === "Shivam" ? "Minakshi" : "Shivam"} sends a message.</p>
          </div>
          {p.canChangeNotifications ? (
            <button onClick={() => setNotifications(!p.notifications)} className={`rounded-full px-4 py-2 text-sm font-semibold ${p.notifications ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700"}`}>
              {p.notifications ? "On" : "Off"}
            </button>
          ) : (
            <span className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">On</span>
          )}
        </div>
        {!p.canChangeNotifications && <p className="text-xs text-slate-500">Set by the admin. It is always on for students.</p>}
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}

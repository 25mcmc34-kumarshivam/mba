"use client";

import Link from "next/link";
import ChatBell from "@/components/ChatBell";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/practice", label: "Practice" },
  { href: "/progress", label: "Progress" },
  { href: "/questions", label: "Question bank" },
  { href: "/analytics", label: "Analytics" },
  { href: "/slot-practice", label: "Slot practice" },
  { href: "/targets", label: "Targets" },
  { href: "/syllabus", label: "Syllabus" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/study-analytics", label: "Study analytics" },
  { href: "/today", label: "Today" },
  { href: "/checklist", label: "Checklist" },
  { href: "/chat", label: "Chat" },
];

export default function Nav() {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);
  const [me, setMe] = useState<{ person: string; avatar: string | null; name: string } | null>(null);
  const [exam, setExam] = useState<string | null>(null);

  useEffect(() => {
    // Re-read the chosen exam whenever it changes anywhere on the site.
    const sync = () => {
      const e = localStorage.getItem("exam");
      setExam(e);
      document.documentElement.dataset.exam = e === "CMAT" ? "CMAT" : "CET";
    };
    sync();
    window.addEventListener("exam-change", sync);
    return () => window.removeEventListener("exam-change", sync);
  }, []);

  useEffect(() => {
    setExam(localStorage.getItem("exam"));
    fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).then((d) => {
      setRole(d?.role ?? null);
      setMe(d ? { person: d.person, avatar: d.avatar, name: d.name } : null);
    });
    fetch("/api/exam").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.exam) localStorage.setItem("exam", d.exam);
      setExam(d?.exam ?? null);
    });
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  // CET-only pages (phase targets) are hidden while CMAT is chosen.
  const visible = links.filter((l) => !(exam === "CMAT" && l.href === "/targets"));
  const all = [...visible, ...(role === "admin" ? [{ href: "/admin", label: "Admin" }] : [])];

  // Each exam has its own colour: CET indigo, CMAT emerald.
  const cmat = exam === "CMAT";
  const accentActive = cmat ? "bg-emerald-600" : "bg-[var(--accent)]";
  const accentText = cmat ? "text-emerald-700" : "text-[var(--accent-text)]";

  return (
    <header className={`sticky top-0 z-40 border-b-4 bg-white ${cmat ? "border-emerald-500" : "border-[var(--accent)]"}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/" className={`font-semibold ${accentText}`}>MBA Prep</Link>
        <nav className="flex flex-wrap gap-3 text-sm">
          {all.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-2 py-1 ${active ? `${accentActive} font-semibold text-white` : `text-slate-600 hover:bg-slate-100 ${accentText}`}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-4 text-sm">
          {me && <ChatBell />}
          <Link href="/" className={`rounded px-2 py-0.5 font-semibold text-white ${exam ? accentActive : "bg-slate-500"}`}>{exam ?? "Choose exam"}</Link>
          {me && (
            <Link href="/profile" className="flex items-center gap-2 rounded-full bg-slate-50 py-1 pl-1 pr-3 ring-1 ring-slate-200 hover:bg-slate-100" title="My profile">
              {me.avatar ? (
                <img src={me.avatar} alt={me.person} className="h-8 w-8 rounded-full object-cover ring-2 ring-indigo-300" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-300 text-xs font-bold">{me.name.slice(0, 1)}</span>
              )}
              <span className="font-semibold text-slate-800">{me.person}</span>
            </Link>
          )}
          <Link href="/settings" className="text-slate-600 hover:text-[var(--accent-text)]">Password</Link>
          <button onClick={logout} className="text-slate-500 hover:text-red-600">Sign out</button>
        </div>
      </div>
    </header>
  );
}

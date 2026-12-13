"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/practice", label: "Practice" },
  { href: "/progress", label: "Progress" },
  { href: "/questions", label: "Question bank" },
];

export default function Nav() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/" className="font-semibold text-indigo-700">MBA Prep</Link>
        <nav className="flex flex-wrap gap-3 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-slate-600 hover:text-indigo-700">
              {l.label}
            </Link>
          ))}
        </nav>
        <button onClick={logout} className="ml-auto text-sm text-slate-500 hover:text-red-600">
          Sign out
        </button>
      </div>
    </header>
  );
}

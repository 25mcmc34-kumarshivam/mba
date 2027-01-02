"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Bell in the top bar: highlighted with the number of unread messages from the other person.
// Also keeps my "online" status up to date.
export default function ChatBell() {
  const [unread, setUnread] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    async function tick() {
      await fetch("/api/chat/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
      const s = await fetch("/api/chat/state").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (alive && s) setUnread(s.unread);
    }
    tick();
    const t = setInterval(tick, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const onChat = pathname === "/chat";
  const shown = onChat ? 0 : unread;
  return (
    <Link
      href="/chat"
      aria-label={shown ? `Chat, ${shown} unread` : "Chat"}
      title={shown ? `${shown} unread message${shown > 1 ? "s" : ""}` : "Chat"}
      className={`relative flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${
        shown ? "bg-amber-400 text-slate-900 shadow ring-2 ring-amber-300 animate-pulse" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      <span aria-hidden>🔔</span>
      {shown > 0 && <span className="rounded-full bg-red-600 px-2 text-xs font-bold text-white">{shown > 99 ? "99+" : shown}</span>}
    </Link>
  );
}

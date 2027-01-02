"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Msg = { id: string; person: string; text: string; media: { kind: string } | null };

const LAST_SEEN = "chatLastSeen";

// Two short rising tones. Browsers only allow sound after the user has clicked or pressed a key on the page.
let audioCtx: AudioContext | null = null;
function unlockAudio() {
  if (audioCtx) return;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (Ctor) audioCtx = new Ctor();
  audioCtx?.resume();
}
function chime() {
  if (!audioCtx || localStorage.getItem("chatSound") === "off") return;
  const t0 = audioCtx.currentTime;
  [660, 880].forEach((freq, i) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.18 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.35);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(t0 + i * 0.18);
    osc.stop(t0 + i * 0.18 + 0.4);
  });
}

function preview(m: Msg) {
  if (m.text) return m.text.length > 90 ? `${m.text.slice(0, 90)}…` : m.text;
  const k = m.media?.kind;
  return k === "image" ? "📷 sent a photo" : k === "audio" ? "🎤 sent an audio" : k === "video" ? "🎬 sent a video" : "📎 sent a file";
}

// Pop-up alerts for new chat messages from the other person, anywhere in the portal.
// Shows a pop-up in the page; with permission, also a browser notification when the tab is in the background.
export default function ChatNotifier() {
  const pathname = usePathname();
  const router = useRouter();
  const [toasts, setToasts] = useState<{ id: string; title: string; body: string }[]>([]);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("unsupported");
  const [sound, setSound] = useState(true);
  const me = useRef<string | null>(null);
  const notifyOn = useRef(true);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    if ("Notification" in window) setPerm(Notification.permission);
    setSound(localStorage.getItem("chatSound") !== "off");
    fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d) notifyOn.current = d.notifications !== false;
    });
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const show = (title: string, body: string, id: string) => {
      setToasts((t) => [...t.slice(-2), { id, title, body }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 8000);
      chime();
      if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
        const n = new Notification(title, { body, tag: "chat" });
        n.onclick = () => {
          window.focus();
          router.push("/chat");
          n.close();
        };
      }
    };

    async function check() {
      if (!alive) return;
      try {
        const last = localStorage.getItem(LAST_SEEN);
        // First visit on this device: start from the latest message without alerting about old ones.
        const r = await fetch(`/api/chat${last ? `?after=${last}` : ""}`);
        if (r.ok) {
          const d = await r.json();
          me.current = d.me;
          const fresh: Msg[] = d.messages;
          if (fresh.length) {
            localStorage.setItem(LAST_SEEN, fresh[fresh.length - 1].id);
            if (last) {
              for (const m of fresh) {
                if (notifyOn.current && m.person !== d.me && pathRef.current !== "/chat") show(`${m.person} sent a message`, preview(m), m.id);
              }
            }
          }
        }
      } catch {
        /* network hiccup: try again next time */
      }
      if (alive) timer = setTimeout(check, 2000);
    }
    check();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [router]);

  async function enable() {
    if (!("Notification" in window)) return;
    setPerm(await Notification.requestPermission());
  }

  return (
    <>
      <button
        onClick={() => {
          const next = !sound;
          setSound(next);
          localStorage.setItem("chatSound", next ? "on" : "off");
          if (next) unlockAudio();
        }}
        aria-label={sound ? "Mute message sound" : "Turn message sound on"}
        className="fixed bottom-4 left-4 z-40 rounded-full bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
        style={{ marginLeft: perm === "default" ? 0 : 0 }}
      >
        {sound ? "🔊" : "🔇"}
      </button>
      {perm === "default" && (
        <button onClick={enable} className="fixed bottom-4 left-20 z-40 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50">
          🔔 Turn on message alerts
        </button>
      )}
      <div className="pointer-events-none fixed left-4 top-20 z-50 flex w-72 flex-col gap-2">
        {toasts.map((t) => (
          <button
            key={t.id}
            onClick={() => router.push("/chat")}
            className="pointer-events-auto animate-[slideIn_0.3s_ease-out] rounded-xl bg-slate-900 p-3 text-left text-white shadow-2xl ring-1 ring-white/10 hover:bg-slate-800"
          >
            <p className="text-sm font-bold">💬 {t.title}</p>
            <p className="mt-0.5 truncate text-sm text-slate-300">{t.body}</p>
          </button>
        ))}
      </div>
    </>
  );
}

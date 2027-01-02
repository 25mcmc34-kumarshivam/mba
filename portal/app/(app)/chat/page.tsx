"use client";

import { useEffect, useRef, useState } from "react";

type Status = { me: string; partner: string; partnerOnline: boolean; partnerLastSeen: string | null; partnerReadId: string | null };

type Msg = { id: string; person: string; text: string; createdAt: string; media: { url: string; kind: "image" | "audio" | "video" | "file"; name: string } | null };

// Turns web addresses in a message into clickable links.
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" className="underline break-all">{p}</a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const latestPartnerId = useRef<string | null>(null);

  // The newest message from the other person is what I have read (while this page is open and visible).
  useEffect(() => {
    const mine = me;
    const fromOther = [...messages].reverse().find((m) => m.person !== mine);
    if (fromOther) latestPartnerId.current = fromOther.id;
  }, [messages, me]);

  // Every 4 seconds: I am online, I have read up to the latest message, and fetch the other person's status.
  useEffect(() => {
    let alive = true;
    async function beat() {
      const body = latestPartnerId.current && document.visibilityState === "visible" ? { read: latestPartnerId.current } : {};
      await fetch("/api/chat/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      const r = await fetch("/api/chat/state").catch(() => null);
      if (alive && r?.ok) setStatus(await r.json());
    }
    beat();
    const t = setInterval(beat, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  // Load the latest messages, then check for new ones every 2 seconds.
  useEffect(() => {
    let alive = true;
    async function poll() {
      const q = lastId.current ? `?after=${lastId.current}` : "";
      const r = await fetch(`/api/chat${q}`);
      if (!alive || !r.ok) return;
      const d = await r.json();
      setMe(d.me);
      if (d.messages.length) {
        lastId.current = d.messages[d.messages.length - 1].id;
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...d.messages.filter((m: Msg) => !seen.has(m.id))];
        });
      }
    }
    poll();
    const t = setInterval(poll, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function post(body: object) {
    const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json()).error ?? "Could not send");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      await post({ text });
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send");
    }
    setSending(false);
  }

  async function sendFile(file: File) {
    setSending(true);
    setError(null);
    try {
      const s = await fetch("/api/chat/sign").then((r) => r.json());
      if (s.error) throw new Error(s.error);
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", s.key);
      form.append("timestamp", String(s.timestamp));
      form.append("folder", s.folder);
      form.append("signature", s.signature);
      const up = await fetch(`https://api.cloudinary.com/v1_1/${s.cloud}/auto/upload`, { method: "POST", body: form });
      const u = await up.json();
      if (!up.ok) throw new Error(u?.error?.message ?? "Upload failed");
      const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("audio/") ? "audio" : file.type.startsWith("video/") ? "video" : "file";
      await post({ media: { url: u.secure_url, kind, name: file.name, publicId: u.public_id }, text: text.trim() });
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the file");
    }
    setSending(false);
  }

  return (
    <div className="flex h-[calc(100vh-10rem)] flex-col overflow-hidden rounded-2xl bg-white shadow">
      <header className="flex items-center justify-between border-b px-5 py-3">
        <div>
          <h1 className="text-lg font-bold">Shivam & Minakshi</h1>
          <p className="text-xs text-slate-500">
            {status ? (
              status.partnerOnline ? (
                <span className="font-semibold text-emerald-600">● {status.partner} is online</span>
              ) : status.partnerLastSeen ? (
                <>● {status.partner} offline · last seen {new Date(status.partnerLastSeen).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</>
              ) : (
                <>● {status.partner} has not opened the portal yet</>
              )
            ) : (
              "Share doubts, links, images, audio and video."
            )}
          </p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
        {messages.length === 0 && <p className="text-center text-sm text-slate-500">No messages yet. Say hello.</p>}
        {messages.map((m) => {
          const mine = m.person === me;
          return (
            <div key={m.id} className={`flex items-end gap-1 ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 shadow-sm ${mine ? "bg-indigo-600 text-white" : "bg-white text-slate-900"}`}>
                <p className={`text-xs font-semibold ${mine ? "text-indigo-100" : "text-slate-500"}`}>{m.person} · {new Date(m.createdAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })}</p>
                {m.text && <p className="whitespace-pre-wrap break-words"><Linkified text={m.text} /></p>}
                {m.media?.kind === "image" && <img src={m.media.url} alt={m.media.name} className="mt-2 max-h-72 rounded-lg" />}
                {m.media?.kind === "audio" && <audio src={m.media.url} controls className="mt-2 w-full" />}
                {m.media?.kind === "video" && <video src={m.media.url} controls className="mt-2 max-h-72 w-full rounded-lg" />}
                {m.media?.kind === "file" && <a href={m.media.url} target="_blank" rel="noreferrer" className="mt-2 block underline">{m.media.name}</a>}
              </div>
              {mine && (
                <span className={`ml-1 mt-auto self-end text-[11px] ${status?.partnerReadId && status.partnerReadId >= m.id ? "font-semibold text-sky-600" : "text-slate-400"}`}>
                  {status?.partnerReadId && status.partnerReadId >= m.id ? "✓✓ Seen" : "✓ Sent"}
                </span>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <p className="bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <form onSubmit={send} className="flex items-center gap-2 border-t bg-white p-3">
        <label className="cursor-pointer rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">
          Attach
          <input type="file" accept="image/*,audio/*,video/*,application/pdf" className="hidden" disabled={sending}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) sendFile(f); e.target.value = ""; }} />
        </label>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message or paste a link..."
          className="flex-1 rounded-lg border px-3 py-2 text-slate-900" />
        <button disabled={sending || !text.trim()} className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white disabled:opacity-40">
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}

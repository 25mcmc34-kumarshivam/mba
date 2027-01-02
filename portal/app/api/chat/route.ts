import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { personOf } from "@/lib/social";

type Media = { url: string; kind: "image" | "audio" | "video" | "file"; name: string; publicId: string };

// Messages newer than ?after=<id>, or the latest 100 when no id is given.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const after = new URL(req.url).searchParams.get("after");
  const db = await getDb();
  const query = after && ObjectId.isValid(after) ? { _id: { $gt: new ObjectId(after) } } : {};
  const rows = await db.collection("messages").find(query).sort({ _id: -1 }).limit(100).toArray();
  rows.reverse();
  return NextResponse.json({
    me: personOf(session.name),
    messages: rows.map((m) => ({
      id: m._id.toString(),
      person: m.person,
      text: m.text ?? "",
      media: m.media ?? null,
      createdAt: new Date(m.createdAt).toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 2000) : "";
  let media: Media | null = null;
  if (body?.media) {
    const cloud = process.env.CLOUDINARY_CLOUD_NAME ?? "";
    const m = body.media as Media;
    // Only files uploaded to our own Cloudinary account are accepted.
    if (typeof m.url !== "string" || !m.url.startsWith(`https://res.cloudinary.com/${cloud}/`)) {
      return NextResponse.json({ error: "Invalid media link" }, { status: 400 });
    }
    media = { url: m.url, kind: ["image", "audio", "video"].includes(m.kind) ? m.kind : "file", name: String(m.name ?? "file").slice(0, 200), publicId: String(m.publicId ?? "") };
  }
  if (!text && !media) return NextResponse.json({ error: "Empty message" }, { status: 400 });
  const db = await getDb();
  const r = await db.collection("messages").insertOne({
    userId: session.userId,
    person: personOf(session.name),
    text,
    media,
    createdAt: new Date(),
  });
  return NextResponse.json({ id: r.insertedId.toString() });
}

import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

// Signs a direct upload to Cloudinary. The API secret stays on the server; the browser uploads the file itself.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !key || !secret) return NextResponse.json({ error: "Cloudinary is not configured" }, { status: 500 });
  const folder = "mba-chat";
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest("hex");
  return NextResponse.json({ cloud, key, folder, timestamp, signature });
}

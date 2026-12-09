import { NextResponse } from "next/server";
import { db } from "@/lib/mongo";

export const dynamic = "force-dynamic";

// Atlas free tier counts data + indexes against its 512 MB limit.
export async function GET() {
  const s = await (await db()).stats();
  return NextResponse.json({ used: (s.dataSize || 0) + (s.indexSize || 0) });
}

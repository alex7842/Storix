import { NextResponse } from "next/server";
import { db, oid } from "@/lib/mongo";

export const dynamic = "force-dynamic";

// Tiny endpoint polled by open pages: returns the workspace's change counters.
export async function GET(_req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const ws = await (await db()).collection("workspaces")
    .findOne({ _id: id }, { projection: { _id: 0, rev: 1 } });
  if (!ws) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ commands: 0, files: 0, secrets: 0, ...ws.rev });
}

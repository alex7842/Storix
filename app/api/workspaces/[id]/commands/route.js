import { NextResponse } from "next/server";
import { db, oid, clean, bump } from "@/lib/mongo";

export const dynamic = "force-dynamic";

const out = (c) => ({ ...clean(c), workspaceId: c.workspaceId.toString() });

export async function GET(_req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json([], { status: 404 });
  const list = await (await db()).collection("commands")
    .find({ workspaceId: id }).sort({ createdAt: -1 }).toArray();
  return NextResponse.json(list.map(out));
}

export async function POST(req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { title, content } = await req.json().catch(() => ({}));
  if (!content?.trim()) return NextResponse.json({ error: "Content required" }, { status: 400 });
  const doc = { workspaceId: id, title: (title || "").trim(), content, createdAt: new Date() };
  const d = await db();
  const r = await d.collection("commands").insertOne(doc);
  await bump(d, id, "commands");
  return NextResponse.json(out({ _id: r.insertedId, ...doc }));
}

export async function DELETE(_req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const d = await db();
  const r = await d.collection("commands").deleteMany({ workspaceId: id });
  await bump(d, id, "commands");
  return NextResponse.json({ ok: true, deleted: r.deletedCount });
}

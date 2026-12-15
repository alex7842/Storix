import { NextResponse } from "next/server";
import { db, oid, bump } from "@/lib/mongo";

export async function PATCH(req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { title, content } = await req.json().catch(() => ({}));
  const set = {};
  if (typeof title === "string") set.title = title.trim();
  if (typeof content === "string") set.content = content;
  const d = await db();
  const doc = await d.collection("commands").findOneAndUpdate({ _id: id }, { $set: set });
  await bump(d, doc?.workspaceId, "commands");
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const d = await db();
  const doc = await d.collection("commands").findOneAndDelete({ _id: id });
  await bump(d, doc?.workspaceId, "commands");
  return NextResponse.json({ ok: true });
}

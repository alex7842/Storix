import { NextResponse } from "next/server";
import { db, oid, bump } from "@/lib/mongo";

export async function PATCH(req, { params }) {
  const sid = oid((await params).sid);
  if (!sid) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { name, value } = await req.json().catch(() => ({}));
  const set = {};
  if (typeof name === "string" && name.trim()) set.name = name.trim();
  if (typeof value === "string" && value) set.value = value;
  const d = await db();
  const doc = await d.collection("secrets").findOneAndUpdate({ _id: sid }, { $set: set });
  await bump(d, doc?.workspaceId, "secrets");
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req, { params }) {
  const sid = oid((await params).sid);
  if (!sid) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const d = await db();
  const doc = await d.collection("secrets").findOneAndDelete({ _id: sid });
  await bump(d, doc?.workspaceId, "secrets");
  return NextResponse.json({ ok: true });
}

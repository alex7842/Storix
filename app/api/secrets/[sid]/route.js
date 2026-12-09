import { NextResponse } from "next/server";
import { db, oid } from "@/lib/mongo";

export async function PATCH(req, { params }) {
  const sid = oid((await params).sid);
  if (!sid) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { name, value } = await req.json().catch(() => ({}));
  const set = {};
  if (typeof name === "string" && name.trim()) set.name = name.trim();
  if (typeof value === "string" && value) set.value = value;
  await (await db()).collection("secrets").updateOne({ _id: sid }, { $set: set });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req, { params }) {
  const sid = oid((await params).sid);
  if (!sid) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await (await db()).collection("secrets").deleteOne({ _id: sid });
  return NextResponse.json({ ok: true });
}

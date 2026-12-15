import { NextResponse } from "next/server";
import { db, oid, clean, bump } from "@/lib/mongo";

export const dynamic = "force-dynamic";

const out = (s) => ({ ...clean(s), workspaceId: s.workspaceId.toString() });

export async function GET(_req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json([], { status: 404 });
  const list = await (await db()).collection("secrets")
    .find({ workspaceId: id }).sort({ createdAt: -1 }).toArray();
  return NextResponse.json(list.map(out));
}

export async function POST(req, { params }) {
  const id = oid((await params).id);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { name, value } = await req.json().catch(() => ({}));
  if (!name?.trim() || typeof value !== "string" || !value)
    return NextResponse.json({ error: "Name and value required" }, { status: 400 });
  const doc = { workspaceId: id, name: name.trim(), value, createdAt: new Date() };
  const d = await db();
  const r = await d.collection("secrets").insertOne(doc);
  await bump(d, id, "secrets");
  return NextResponse.json(out({ _id: r.insertedId, ...doc }));
}

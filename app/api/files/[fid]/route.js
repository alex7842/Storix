import { NextResponse } from "next/server";
import { db, oid, bump } from "@/lib/mongo";

export async function DELETE(_req, { params }) {
  const fid = oid((await params).fid);
  if (!fid) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const d = await db();
  await d.collection("file_chunks").deleteMany({ fileId: fid });
  const file = await d.collection("files").findOneAndDelete({ _id: fid });
  if (file?.complete) await bump(d, file.workspaceId, "files");
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { USERNAME, COOKIE, COOKIE_MAX_AGE, authToken } from "@/lib/auth";

export async function POST(req) {
  const { username } = await req.json().catch(() => ({}));
  if (username?.trim() !== USERNAME)
    return NextResponse.json({ error: "Invalid username" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await authToken(), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: COOKIE_MAX_AGE,
  });
  return res;
}

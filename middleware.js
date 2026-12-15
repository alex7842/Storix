import { NextResponse } from "next/server";
import { authToken, COOKIE } from "./lib/auth";

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/login") || pathname.startsWith("/api/login")) return NextResponse.next();
  // the MCP endpoint checks its own secret token in the URL
  if (pathname.startsWith("/api/mcp/")) return NextResponse.next();
  if (req.cookies.get(COOKIE)?.value === (await authToken())) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

export const USERNAME = "master";
export const COOKIE = "storix_auth";
// browsers cap cookie lifetime at ~400 days; the token itself never expires
export const COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

export async function authToken() {
  const data = new TextEncoder().encode(`${USERNAME}:${process.env.AUTH_SECRET || "storix"}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

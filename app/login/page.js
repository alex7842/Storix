"use client";
import { useState } from "react";

export default function Login() {
  const [username, setU] = useState("");
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    if (r.ok) location.href = "/";
    else setErr("Invalid username");
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>Storix</h1>
      <input placeholder="Username" value={username} onChange={(e) => setU(e.target.value)}
        autoFocus autoCapitalize="none" autoComplete="username" />
      <button className="primary">Login</button>
      {err && <div className="err">{err}</div>}
    </form>
  );
}

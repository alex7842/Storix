"use client";
import { useState } from "react";
import { api, copyText } from "@/lib/client";

const MASK = "••••••••••••";

function Secret({ s, onChange }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.name);
  const [value, setValue] = useState(s.value);

  async function copy() {
    if (await copyText(s.value)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }
  async function save() {
    await api(`/api/secrets/${s.id}`, { method: "PATCH", body: { name, value } });
    setEditing(false);
    onChange();
  }
  async function remove() {
    await api(`/api/secrets/${s.id}`, { method: "DELETE" });
    onChange();
  }

  if (editing) {
    return (
      <div className="file-row" style={{ flexWrap: "wrap" }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" style={{ flex: "1 1 160px" }} />
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value" style={{ flex: "2 1 220px" }} />
        <div className="row">
          <button className="primary" onClick={save}>Save</button>
          <button onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="file-row">
      <div style={{ minWidth: 0, flex: 1 }}>
        <div><strong>{s.name}</strong></div>
        <code className="secret-value">{shown ? s.value : MASK}</code>
      </div>
      <div className="row">
        <button onClick={() => setShown(!shown)} title={shown ? "Hide" : "Show"}>
          {shown ? "🙈 Hide" : "👁 Show"}
        </button>
        <button className="primary" onClick={copy}>{copied ? "Copied!" : "Copy"}</button>
        <button onClick={() => setEditing(true)}>Edit</button>
        <button className="danger" onClick={remove}>Delete</button>
      </div>
    </div>
  );
}

export default function Secrets({ wsId, secrets, reload }) {
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [err, setErr] = useState("");

  async function add(e) {
    e.preventDefault();
    if (!name.trim() || !value) return;
    try {
      await api(`/api/workspaces/${wsId}/secrets`, { method: "POST", body: { name, value } });
      setName("");
      setValue("");
      setShowNew(false);
      setErr("");
      reload();
    } catch (e) { setErr(e.message); }
  }

  return (
    <div className="card">
      <form className="row" onSubmit={add} style={{ marginBottom: 8 }}>
        <input placeholder="Name (e.g. DB password)" value={name}
          onChange={(e) => setName(e.target.value)} style={{ flex: "1 1 160px", width: "auto" }} />
        <input placeholder="Secret value" type={showNew ? "text" : "password"} value={value}
          onChange={(e) => setValue(e.target.value)} style={{ flex: "2 1 200px", width: "auto" }}
          autoComplete="new-password" />
        <button type="button" onClick={() => setShowNew(!showNew)}>{showNew ? "🙈" : "👁"}</button>
        <button className="primary">Add</button>
      </form>
      {err && <div className="err">{err}</div>}
      {secrets === null ? <div className="muted">Loading…</div> :
        secrets.length === 0 ? <div className="muted">No secrets yet.</div> :
        secrets.map((s) => <Secret key={s.id} s={s} onChange={reload} />)}
    </div>
  );
}

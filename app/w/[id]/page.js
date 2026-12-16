"use client";
import { useEffect, useState, use } from "react";
import Link from "next/link";
import { api, copyText } from "@/lib/client";
import Files from "./files";
import Secrets from "./secrets";

function Command({ c, onChange }) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(c.title);
  const [content, setContent] = useState(c.content);

  async function copy() {
    if (await copyText(c.content)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }
  async function save() {
    await api(`/api/commands/${c.id}`, { method: "PATCH", body: { title, content } });
    setEditing(false);
    onChange();
  }
  async function remove() {
    await api(`/api/commands/${c.id}`, { method: "DELETE" });
    onChange();
  }

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <strong>{c.title || "Untitled"}</strong>{" "}
          <span className="muted">{new Date(c.createdAt).toLocaleString()}</span>
        </div>
        <div className="row">
          <button className="primary" onClick={copy}>{copied ? "Copied!" : "Copy"}</button>
          <button onClick={() => setEditing(!editing)}>{editing ? "Cancel" : "Edit"}</button>
          <button className="danger" onClick={remove}>Delete</button>
        </div>
      </div>
      {editing ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
          <textarea value={content} onChange={(e) => setContent(e.target.value)} />
          <div><button className="primary" onClick={save}>Save</button></div>
        </div>
      ) : (
        <pre>{c.content}</pre>
      )}
    </div>
  );
}

export default function Workspace({ params }) {
  const { id } = use(params);
  const [ws, setWs] = useState(null);
  const [list, setList] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [err, setErr] = useState("");

  const [files, setFiles] = useState(null);
  const [tab, setTab] = useState("commands");
  useEffect(() => {
    try { const t = localStorage.getItem("storix_tab"); if (t) setTab(t); } catch {}
  }, []);
  const pickTab = (t) => {
    setTab(t);
    try { localStorage.setItem("storix_tab", t); } catch {}
  };

  const load = () => api(`/api/workspaces/${id}/commands`).then(setList).catch((e) => setErr(e.message));
  const loadFiles = () => api(`/api/workspaces/${id}/files`).then(setFiles).catch((e) => setErr(e.message));
  const [secrets, setSecrets] = useState(null);
  const loadSecrets = () => api(`/api/workspaces/${id}/secrets`).then(setSecrets).catch((e) => setErr(e.message));
  const loadAll = () => { load(); loadFiles(); loadSecrets(); };
  useEffect(() => {
    api(`/api/workspaces/${id}`).then(setWs).catch((e) => setErr(e.message));
    loadAll();
  }, [id]);

  // auto-refresh: every 20s (only while this tab is visible) check the
  // workspace's change counters and reload just the list that changed
  const POLL_MS = 20000;
  const [live, setLive] = useState(false);
  useEffect(() => {
    let last = null, timer = null, stopped = false;
    async function check() {
      if (stopped || document.hidden) return;
      try {
        const r = await fetch(`/api/workspaces/${id}/rev`, { cache: "no-store" });
        if (r.status === 401) { location.href = "/login"; return; }
        if (!r.ok) throw new Error();
        const rev = await r.json();
        if (last) {
          if (rev.commands !== last.commands) load();
          if (rev.files !== last.files) loadFiles();
          if (rev.secrets !== last.secrets) loadSecrets();
        }
        last = rev;
        setLive(true);
      } catch { setLive(false); }
    }
    const start = () => { clearInterval(timer); timer = setInterval(check, POLL_MS); };
    // coming back to the tab or window: check right away, then restart the cycle
    const onVisible = () => { if (!document.hidden) { check(); start(); } else clearInterval(timer); };
    check();
    start();
    const onFocus = () => { check(); start(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true; clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [id]);

  async function add(e) {
    e.preventDefault();
    if (!content.trim()) return;
    try {
      await api(`/api/workspaces/${id}/commands`, { method: "POST", body: { title, content } });
      setTitle("");
      setContent("");
      load();
    } catch (e) { setErr(e.message); }
  }

  async function clearAll() {
    if (!list?.length || !confirm(`Clear all ${list.length} commands in this workspace?`)) return;
    await api(`/api/workspaces/${id}/commands`, { method: "DELETE" });
    load();
  }

  return (
    <div className="wrap">
      <div className="bar">
        <div>
          <Link href="/">← Workspaces</Link>
          <h1>
            {ws?.name || "…"}{" "}
            <span className="muted" style={{ color: live ? "#4ade80" : "#888" }}>
              ● {live ? "Auto-refresh" : "Offline"}
            </span>
          </h1>
        </div>
        <div className="row">
          <button onClick={loadAll}>Refresh</button>        </div>
      </div>

      <div className="tabs">
        <button className={tab === "commands" ? "tab active" : "tab"} onClick={() => pickTab("commands")}>
          Commands <span className="badge">{list?.length ?? 0}</span>
        </button>
        <button className={tab === "files" ? "tab active" : "tab"} onClick={() => pickTab("files")}>
          Files <span className="badge">{files?.length ?? 0}</span>
        </button>
        <button className={tab === "secrets" ? "tab active" : "tab"} onClick={() => pickTab("secrets")}>
          Secrets <span className="badge">{secrets?.length ?? 0}</span>
        </button>
      </div>
      {err && <div className="err">{err}</div>}

      {/* kept mounted so uploads keep their progress when switching tabs */}
      <div style={{ display: tab === "files" ? "block" : "none" }}>
        <Files wsId={id} files={files} reload={loadFiles} />
      </div>
      {tab === "secrets" && <Secrets wsId={id} secrets={secrets} reload={loadSecrets} />}
      {tab === "commands" && (
        <>
          <form className="card post" onSubmit={add}>
            <textarea
              placeholder="Paste command / text here  (Ctrl+Enter to post)"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) add(e); }}
            />
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="primary">Post</button>
            </div>
          </form>
          {list?.length > 0 && (
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
              <button className="danger" onClick={clearAll}>Clear all</button>
            </div>
          )}
          {list === null ? <div className="muted">Loading…</div> :
            list.length === 0 ? <div className="muted">No commands yet.</div> :
            list.map((c) => <Command key={c.id} c={c} onChange={load} />)}
        </>
      )}
    </div>
  );
}

// Remote MCP server (Streamable HTTP, stateless JSON responses) so Claude can
// save and read Storix commands. Add it in Claude: Settings → Connectors →
// Add custom connector → https://<site>/api/mcp/<MCP_TOKEN>
import { timingSafeEqual } from "node:crypto";
import { db, bump } from "@/lib/mongo";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SERVER = { name: "storix", version: "1.0.0" };
const SUPPORTED = ["2025-06-18", "2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "list_workspaces",
    description: "List all Storix workspaces with how many commands each holds. Call this to find the right workspace name before saving.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "save_command",
    description:
      "Save a command or code snippet into a Storix workspace so the user can copy it on another machine (e.g. inside a VM). " +
      "Save the exact command text only, without markdown fences. Use one call per command. " +
      "The workspace is matched by name ignoring case, spaces and punctuation, and is created if it does not exist.",
    inputSchema: {
      type: "object",
      properties: {
        workspace: { type: "string", description: "Workspace name, e.g. 'adani-lb'" },
        content: { type: "string", description: "The exact command or code to save" },
        title: { type: "string", description: "Short description of what the command does" },
      },
      required: ["workspace", "content"],
      additionalProperties: false,
    },
  },
  {
    name: "get_commands",
    description: "Read the most recent commands saved in a Storix workspace, newest first.",
    inputSchema: {
      type: "object",
      properties: {
        workspace: { type: "string", description: "Workspace name" },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "How many to return (default 10)" },
      },
      required: ["workspace"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function findWorkspace(d, name, create) {
  const key = norm(name);
  if (!key) throw new Error("Workspace name is required");
  const all = await d.collection("workspaces").find({}, { projection: { name: 1 } }).toArray();
  const hit = all.find((w) => norm(w.name) === key);
  if (hit || !create) return { ws: hit, created: false };
  const doc = { name: String(name).trim(), createdAt: new Date() };
  const r = await d.collection("workspaces").insertOne(doc);
  return { ws: { _id: r.insertedId, ...doc }, created: true };
}

const text = (t, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError && { isError: true }) });

async function callTool(name, args = {}) {
  const d = await db();
  if (name === "list_workspaces") {
    const all = await d.collection("workspaces").find().sort({ createdAt: -1 }).toArray();
    if (!all.length) return text("No workspaces yet.");
    const counts = await d.collection("commands")
      .aggregate([{ $group: { _id: "$workspaceId", n: { $sum: 1 } } }]).toArray();
    const by = Object.fromEntries(counts.map((c) => [c._id.toString(), c.n]));
    return text(all.map((w) => `- ${w.name} (${by[w._id.toString()] || 0} commands)`).join("\n"));
  }
  if (name === "save_command") {
    const content = typeof args.content === "string" ? args.content : "";
    if (!content.trim()) return text("content is required", true);
    const { ws, created } = await findWorkspace(d, args.workspace, true);
    await d.collection("commands").insertOne({
      workspaceId: ws._id,
      title: String(args.title || "").trim().slice(0, 200),
      content,
      createdAt: new Date(),
      source: "claude",
    });
    await bump(d, ws._id, "commands");
    return text(`Saved to workspace "${ws.name}"${created ? " (new workspace created)" : ""}.`);
  }
  if (name === "get_commands") {
    const { ws } = await findWorkspace(d, args.workspace, false);
    if (!ws) return text(`No workspace named "${args.workspace}". Use list_workspaces to see the names.`, true);
    const limit = Math.min(Math.max(parseInt(args.limit) || 10, 1), 50);
    const list = await d.collection("commands").find({ workspaceId: ws._id })
      .sort({ createdAt: -1 }).limit(limit).toArray();
    if (!list.length) return text(`Workspace "${ws.name}" has no commands.`);
    return text(list.map((c, i) =>
      `${i + 1}. ${c.title || "Untitled"} (${c.createdAt.toISOString()})\n${c.content}`).join("\n\n"));
  }
  return null;
}

async function handle(msg) {
  const { id, method, params } = msg || {};
  const isNotification = id === undefined || id === null;
  const ok = (result) => ({ jsonrpc: "2.0", id, result });
  const fail = (code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

  if (!msg || msg.jsonrpc !== "2.0" || typeof method !== "string") return fail(-32600, "Invalid request");
  if (isNotification) return null; // e.g. notifications/initialized

  switch (method) {
    case "initialize": {
      const asked = params?.protocolVersion;
      return ok({
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: {} },
        serverInfo: SERVER,
        instructions: "Storix stores commands for copy/paste on other machines. Use save_command to save commands the user asks to keep.",
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      try {
        const r = await callTool(params?.name, params?.arguments);
        return r ? ok(r) : fail(-32602, `Unknown tool: ${params?.name}`);
      } catch (e) {
        return ok(text(`Error: ${e.message}`, true));
      }
    }
    default:
      return fail(-32601, `Method not found: ${method}`);
  }
}

function tokenOk(given) {
  const want = process.env.MCP_TOKEN || "";
  if (!want || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req, { params }) {
  if (!tokenOk((await params).token)) return new Response("Not found", { status: 404 });
  const body = await req.json().catch(() => null);
  if (body === null) {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  }
  const msgs = Array.isArray(body) ? body : [body];
  const replies = (await Promise.all(msgs.map(handle))).filter(Boolean);
  if (!replies.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? replies : replies[0]);
}

// No server-initiated stream: this server only answers POSTs.
export async function GET(_req, { params }) {
  if (!tokenOk((await params).token)) return new Response("Not found", { status: 404 });
  return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE(_req, { params }) {
  if (!tokenOk((await params).token)) return new Response("Not found", { status: 404 });
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import handler from "../api/actions";
const origin = "http://127.0.0.1:4173";
process.env.SUPABASE_URL = origin + "/fixture";
process.env.SUPABASE_SERVICE_ROLE_KEY = "qa-local-only";
process.env.VITE_SUPABASE_ANON_KEY = "qa-local-only";
delete process.env.GROQ_API_KEY;
delete process.env.GEMINI_API_KEY;
const tables = new Map<string, Array<Record<string, any>>>();
const users = new Map<string, any>();
const tokens = new Map<string, any>();
const stamp = () => new Date().toISOString();
let id = 0;
function reply(res: ServerResponse, status: number, value?: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(value === undefined ? undefined : JSON.stringify(value));
}
async function json(req: IncomingMessage) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString();
    if (raw.length > 230000) throw new Error("Local fixture request too large");
  }
  return raw ? JSON.parse(raw) : {};
}
function tokenFor(user: any) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const encode = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const access_token = encode({ alg: "HS256", typ: "JWT" }) + "." +
    encode({ sub: user.id, exp: expires_at, email: user.email, role: "authenticated", aal: "aal1", session_id: user.id }) + ".local-fixture";
  tokens.set(access_token, user);
  return { access_token, expires_at, expires_in: 3600, refresh_token: "local-only-" + user.id, token_type: "bearer", user };
}
function drop(table: string, rows: any[]) {
  if (!rows.length) return;
  const gone = new Set(rows.map(x => x.id));
  const cascade = (child: string, key: string) => {
    const list = tables.get(child) ?? [];
    const removed = list.filter(r => gone.has(r[key]));
    tables.set(child, list.filter(r => !gone.has(r[key])));
    drop(child, removed);
  };
  const nullOut = (child: string, key: string) => {
    for (const r of tables.get(child) ?? []) if (gone.has(r[key])) r[key] = null;
  };
  if (table === "projects") { cascade("files", "project_id"); nullOut("chats","project_id"); nullOut("roadmaps","project_id"); }
  if (table === "files") { cascade("chats", "file_id"); nullOut("chats", "note_id"); }
  if (table === "chats") { cascade("messages", "chat_id"); nullOut("roadmaps","chat_id"); }
  if (table === "roadmaps") cascade("roadmap_nodes", "roadmap_id");
}
export function fixture(): Plugin {
  return { name: "twigora-local-fixture",
    transformIndexHtml(html) {
      return html.replace("</body>", '<aside style="position:fixed;bottom:0;right:0;z-index:9999;background:#202918;color:#edf4dd;padding:5px 10px;border-radius:6px 0 0 0;font:12px system-ui;pointer-events:none">Twigora QA preview · dummy data · no live AI or payments</aside></body>');
    }, configureServer(server) {
    server.httpServer?.once("listening", () => {
      const address = server.httpServer?.address();
      if (address && typeof address !== "string") process.env.SUPABASE_URL = "http://127.0.0.1:" + address.port + "/fixture";
    });
    server.middlewares.use(async (req,res,next) => {
      const u = new URL(req.url ?? "/", origin);
      if (u.pathname !== "/api/actions" && !u.pathname.startsWith("/fixture/")) return next();
      try {
        if (u.pathname === "/api/actions") {
          const body = req.method === "POST" ? await json(req) : undefined;
          return void await handler({ method: req.method, headers: req.headers, body },
            { status: (code: number) => ({ json: (data: unknown) => reply(res, code, data) }) });
        }
        const token = req.headers.authorization?.replace(/^Bearer /i,"") ?? "";
        if (u.pathname === "/fixture/auth/v1/user") {
          const user = tokens.get(token);
          return reply(res, user ? 200 : 401, user || { msg: "Invalid fixture session" });
        }
        if (u.pathname === "/fixture/auth/v1/logout") return reply(res, 204);
        const adminDelete = u.pathname.match(/^\/fixture\/auth\/v1\/admin\/users\/(.+)$/);
        if (adminDelete && req.method === "GET" && token === "qa-local-only") {
          const user = [...users.values()].find((x) => x.id === decodeURIComponent(adminDelete[1]));
          return reply(res, user ? 200 : 404, user || { msg: "User not found" });
        }
        if (adminDelete && req.method === "DELETE" && token === "qa-local-only") {
          const userId = decodeURIComponent(adminDelete[1]);
          for (const [email, user] of users) if (user.id === userId) users.delete(email);
          for (const [t, user] of tokens) if (user.id === userId) tokens.delete(t);
          for (const [table, list] of tables) tables.set(table, list.filter((row) => row.user_id !== userId));
          return reply(res, 200, {});
        }
        if (u.pathname.endsWith("/token") || u.pathname.endsWith("/signup")) {
          const { email, password } = await json(req);
          if (!String(email).endsWith("@example.test") || password !== "TwigoraFixture123")
            return reply(res,400,{ error_code:"invalid_credentials", msg:"Use a synthetic fixture account" });
          let user = users.get(email);
          const signup = u.pathname.endsWith("/signup");
          if (!user && !signup && !["tester@example.test","second@example.test"].includes(email))
            return reply(res,400,{error_code:"invalid_credentials", msg:"No fixture account" });
          if (user && signup) return reply(res,400,{error_code:"user_already_exists", msg:"Fixture account already exists" });
          if (!user) {
            user = { id: crypto.randomUUID(), aud:"authenticated", role:"authenticated", email, app_metadata:{provider:"email",providers:["email"]}, user_metadata:{}, created_at:stamp() };
            users.set(email,user);
          }
          return reply(res,200,tokenFor(user));
        }
        if (u.pathname === "/fixture/rest/v1/rpc/append_twigora_note_reply" && token === "qa-local-only") {
          const a = await json(req);
          const note = (tables.get("files") ?? []).find(x => x.id === a.p_note_id && x.user_id === a.p_user_id && x.file_type === "note");
          const msg = (tables.get("messages") ?? []).find(x => x.id === a.p_message_id && x.user_id === a.p_user_id && x.role === "assistant");
          const chat = msg && (tables.get("chats") ?? []).find(x => x.id === msg.chat_id && x.user_id === a.p_user_id);
          if (!note || !chat || (chat.project_id != null && chat.project_id !== note.project_id)) return reply(res, 200, false);
          note.content = [note.content, String(a.p_content).trim()].filter(Boolean).join("\n\n");
          note.note_version = (note.note_version ?? 0) + 1;
          return reply(res, 200, true);
        }
        const table = u.pathname.match(/^\/fixture\/rest\/v1\/(\w+)$/)?.[1];
        if (!table || token !== "qa-local-only") return reply(res,404,{message:"Not implemented in fixture"});
        const list = tables.get(table) ?? [];
        tables.set(table,list);
        const matched = list.filter(row => [...u.searchParams].every(([k,v]) => !v.startsWith("eq.") || String(row[k]) === v.slice(3)));
        const prefer = req.headers.prefer ?? "";
        if (req.method === "POST") {
          const body = await json(req);
          const source = Array.isArray(body) ? body : [body];
          const result = source.map(values => {
            const old = prefer.includes("resolution=merge-duplicates") && list.find(row => row.user_id === values.user_id);
            if (old) { Object.assign(old,values); return old; }
            const row = { id: ++id, created_at: stamp(), updated_at: stamp(), ...(table === "files" ? {note_version: 0} : {}), ...values };
            list.push(row);
            return row;
          });
          return reply(res,201,prefer.includes("return=representation") ? (req.headers.accept?.includes("+json") ? result[0] : result) : undefined);
        }
        if (req.method === "PATCH") {
          const body = await json(req);
          matched.forEach(row => Object.assign(row,body));
          if (prefer.includes("return=representation")) {
            if (String(req.headers.accept).includes("vnd.pgrst.object")) {
              return matched.length === 1 ? reply(res,200,matched[0]) :
                reply(res,406,{code:"PGRST116",details:"The result contains 0 rows",message:"JSON object requested, multiple (or no) rows returned"});
            }
            return reply(res,200,matched);
          }
          return reply(res,204);
        }
        if (req.method === "DELETE") {
          tables.set(table,list.filter(row => !matched.includes(row)));
          drop(table,matched);
          return reply(res,204);
        }
        const sort = u.searchParams.get("order");
        if (sort) {
          const [key,direction] = sort.split(".");
          matched.sort((a,b) => (a[key] === b[key] ? 0 : a[key] > b[key] ? 1 : -1) * (direction === "desc" ? -1 : 1));
        }
        return reply(res,200,matched);
      } catch (e) {
        console.error("Local fixture exception", e);
        return reply(res,500,{ error: "Local fixture error" });
      }
    });
  }};
}

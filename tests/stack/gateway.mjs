// Kleine vervanger van de Supabase-gateway voor lokale tests: REST via PostgREST, opslag op schijf met dezelfde RLS, en inloggen.
import http from "node:http"; import { createHmac, createHash } from "node:crypto"; import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const { STACK_DIR, PG_PORT = "55432", REST_PORT = "55430", PORT = "55431", JWT_SECRET, ANON_KEY } = process.env, FILES = path.join(STACK_DIR, "files");
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const sign = (p) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(p)}`; return `${h}.${createHmac("sha256", JWT_SECRET).update(h).digest("base64url")}`; };
const verify = (t) => { const [h, p, s] = (t ?? "").split("."); if (!s || createHmac("sha256", JWT_SECRET).update(`${h}.${p}`).digest("base64url") !== s) return null; const c = JSON.parse(Buffer.from(p, "base64url")); return c.exp > Date.now() / 1000 ? c : null; };
const sql = (q, vars = {}) => execFileSync("psql", ["-h", STACK_DIR, "-p", PG_PORT, "-U", "postgres", "-d", "wi", "-At", ...Object.entries(vars).flatMap(([k, v]) => ["-v", `${k}=${v}`])], { input: q, encoding: "utf8" }).trim();
const session = (u) => { const exp = Math.floor(Date.now() / 1000) + 3600, user = { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }; return { access_token: sign({ sub: u.id, role: "authenticated", aud: "authenticated", email: u.email, exp }), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: b64(u), user }; };
http.createServer(async (q, r) => {
  const url = new URL(q.url, "http://x"), body = await new Promise((ok) => { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => ok(Buffer.concat(c))); });
  const json = (s, x) => { r.writeHead(s, { "content-type": "application/json" }); r.end(JSON.stringify(x)); }, bearer = q.headers.authorization?.replace(/^Bearer /, ""), auth = bearer && bearer !== ANON_KEY ? verify(bearer) : null;
  const rest = (method, p, data) => fetch(`http://127.0.0.1:${REST_PORT}${p}`, { method, headers: { "content-type": "application/json", ...(q.headers["x-wi-token"] ? { "x-wi-token": q.headers["x-wi-token"] } : {}), ...(auth ? { authorization: `Bearer ${bearer}` } : {}) }, body: data });
  try {
    if (url.pathname.startsWith("/rest/v1")) {
      const h = { ...q.headers }; delete h.host; delete h.connection; delete h["content-length"]; delete h["accept-encoding"]; if (!auth) delete h.authorization;
      const x = await fetch(`http://127.0.0.1:${REST_PORT}${url.pathname.slice(8)}${url.search}`, { method: q.method, headers: h, body: body.length ? body : undefined }), hs = Object.fromEntries(x.headers); delete hs["transfer-encoding"]; delete hs.connection;
      r.writeHead(x.status, hs); return r.end(Buffer.from(await x.arrayBuffer()));
    }
    if (url.pathname === "/auth/v1/token") {
      const b = JSON.parse(body); let u;
      if (b.refresh_token) u = JSON.parse(Buffer.from(b.refresh_token, "base64url"));
      else { const id = sql("select id from auth.users where email = :'e' and password = :'p'", { e: b.email, p: createHash("sha256").update(b.password).digest("hex") }); if (id) u = { id, email: b.email }; }
      return u ? json(200, session(u)) : json(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
    }
    if (url.pathname === "/auth/v1/user") return auth ? json(200, session({ id: auth.sub, email: auth.email }).user) : json(401, { msg: "invalid" });
    if (url.pathname === "/auth/v1/logout") { r.writeHead(204); return r.end(); }
    const m = url.pathname.match(/^\/storage\/v1\/object\/(sign\/)?(?:authenticated\/)?(website-monitor)(?:\/(.+))?$/);
    if (m) {
      const file = path.join(FILES, path.normalize(m[3] ?? "").replace(/^(\.\.\/)+/, "")), role = async () => (await (await rest("POST", "/rpc/wi_role", "{}")).json());
      const send = () => { if (!fs.existsSync(file)) return json(404, { error: "not_found", message: "Object not found" }); r.writeHead(200, { "content-type": "image/webp" }); r.end(fs.readFileSync(file)); };
      if (m[1] && q.method === "GET") return verify(url.searchParams.get("token"))?.name === m[3] ? send() : json(400, { error: "InvalidSignature" });
      if (m[1]) { if (!(await role())) return json(400, { message: "Object not found" }); const p = JSON.parse(body), one = (n) => `/object/sign/website-monitor/${n}?token=${sign({ name: n, exp: Date.now() / 1000 + (p.expiresIn ?? 60) })}`; return json(200, p.paths ? p.paths.map((n) => ({ path: n, error: null, signedURL: one(n) })) : { signedURL: one(m[3]) }); }
      if (q.method === "GET") return (await role()) ? send() : json(400, { message: "Object not found" });
      if ((await role()) !== "collector") return json(403, { message: "new row violates row-level security policy" });
      if (fs.existsSync(file)) return json(409, { message: "The resource already exists" });
      let data = body; const ct = q.headers["content-type"] ?? ""; if (ct.startsWith("multipart/")) { const f = await new Response(body, { headers: { "content-type": ct } }).formData(); for (const v of f.values()) if (typeof v !== "string") data = Buffer.from(await v.arrayBuffer()); }
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); return json(200, { Key: `website-monitor/${m[3]}`, Id: "x" });
    }
    json(404, { message: "onbekend pad" });
  } catch (e) { json(500, { message: String(e) }); }
}).listen(Number(PORT), "127.0.0.1", () => console.log("gateway klaar"));

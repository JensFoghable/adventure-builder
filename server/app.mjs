import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { MAX_BODY, RARITIES, checkAdventure } from "./validate.mjs";

const ID = /^[0-9a-f]{16}$/;
const STATUSES = ["new", "approved", "rejected"];
const DEFAULT_ORIGINS = ["https://jensfoghable.github.io", "http://localhost:*", "http://127.0.0.1:*"];

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function originAllowed(list, origin) {
  return list.some((o) => (o.endsWith(":*") ? new RegExp(`^${escapeRe(o.slice(0, -2))}:\\d{1,5}$`).test(origin) : o === origin));
}

class Limiter {
  constructor(max, windowMs, now) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
    this.hits = new Map();
  }
  take(key) {
    const t = this.now();
    const list = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs);
    if (list.length >= this.max) {
      this.hits.set(key, list);
      return false;
    }
    list.push(t);
    this.hits.set(key, list);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.some((x) => t - x < this.windowMs)) this.hits.delete(k);
    return true;
  }
}

const digest = (s) => crypto.createHash("sha256").update(String(s)).digest();

async function writeJson(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2) + "\n");
  await fs.rename(tmp, file);
}

export function createApp(options = {}) {
  const dataDir = path.resolve(options.dataDir ?? "server/data");
  const stagingDir = path.resolve(options.stagingDir ?? path.join(dataDir, "staging"));
  const submissionsDir = path.join(dataDir, "submissions");
  const adminToken = options.adminToken || "";
  const origins = options.origins ?? DEFAULT_ORIGINS;
  const convert = options.convert ?? null;
  const now = options.now ?? (() => Date.now());
  const trustProxy = !!options.trustProxy;
  const submitLimit = new Limiter(options.submitLimit ?? 5, options.submitWindowMs ?? 3600_000, now);
  const failLimit = new Limiter(options.authFailLimit ?? 20, 3600_000, now);
  const approving = new Set();
  const maxSubmissions = options.maxSubmissions ?? 2000;

  const metaFile = (id) => path.join(submissionsDir, id, "meta.json");
  const readMeta = async (id) => {
    if (!ID.test(id)) throw new HttpError(404, "Not found.");
    try {
      return JSON.parse(await fs.readFile(metaFile(id), "utf8"));
    } catch {
      throw new HttpError(404, "Not found.");
    }
  };

  function clientIp(req) {
    if (trustProxy) {
      const f = String(req.headers["x-forwarded-for"] ?? "").split(",").pop().trim();
      if (f) return f;
    }
    return req.socket.remoteAddress ?? "unknown";
  }

  async function readBody(req) {
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > MAX_BODY) throw new HttpError(413, "The file is larger than 2 MB.");
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw new HttpError(413, "The file is larger than 2 MB.");
      chunks.push(c);
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  async function readJson(req) {
    const text = await readBody(req);
    try {
      return { text, value: JSON.parse(text) };
    } catch {
      throw new HttpError(400, "The body is not valid JSON.");
    }
  }

  function requireAdmin(req) {
    if (!adminToken) throw new HttpError(404, "Not found.");
    const ip = clientIp(req);
    const m = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""));
    const ok = !!m && crypto.timingSafeEqual(digest(m[1]), digest(adminToken));
    if (!ok) {
      if (!failLimit.take(ip)) throw new HttpError(429, "Too many failed attempts. Try again later.");
      throw new HttpError(401, "Wrong or missing token.");
    }
  }

  async function submit(req) {
    if (!submitLimit.take(clientIp(req))) throw new HttpError(429, "Too many submissions from your address. Try again in a while.");
    const { text, value } = await readJson(req);
    const check = checkAdventure(value);
    if (!check.ok) throw new HttpError(422, check.error);
    let count = 0;
    try { count = (await fs.readdir(submissionsDir)).filter((n) => ID.test(n)).length; } catch { }
    if (count >= maxSubmissions) throw new HttpError(503, "We have too many adventures waiting for review. Try again later, or share the file in Discord.");
    const id = crypto.randomBytes(8).toString("hex");
    const dir = path.join(submissionsDir, id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "adventure.json"), text);
    await writeJson(metaFile(id), {
      id,
      status: "new",
      name: value.meta.name.trim(),
      author: value.meta.author.trim(),
      submittedRarity: value.meta.rarity,
      rarity: null,
      receivedAt: new Date(now()).toISOString(),
      plate: { ring: value.plate.ring, opening: value.plate.opening },
      note: "",
    });
    return [201, { id, status: "new" }];
  }

  async function list(url) {
    const status = url.searchParams.get("status");
    const rarity = url.searchParams.get("rarity");
    if (status && !STATUSES.includes(status)) throw new HttpError(400, "Unknown status.");
    if (rarity && !RARITIES.includes(rarity)) throw new HttpError(400, "Unknown rarity.");
    let ids = [];
    try {
      ids = (await fs.readdir(submissionsDir)).filter((n) => ID.test(n));
    } catch { }
    const items = [];
    for (const id of ids) {
      try {
        const m = JSON.parse(await fs.readFile(metaFile(id), "utf8"));
        if ((!status || m.status === status) && (!rarity || m.submittedRarity === rarity)) items.push(m);
      } catch { }
    }
    items.sort((a, b) => (a.receivedAt < b.receivedAt ? 1 : -1));
    return [200, { items }];
  }

  async function getOne(id) {
    const meta = await readMeta(id);
    const adventure = JSON.parse(await fs.readFile(path.join(submissionsDir, id, "adventure.json"), "utf8"));
    let report = null;
    try {
      report = JSON.parse(await fs.readFile(path.join(submissionsDir, id, "convert.json"), "utf8"));
    } catch { }
    return [200, { meta, adventure, report }];
  }

  async function approve(req, id) {
    const meta = await readMeta(id);
    const { value: body } = await readJson(req);
    const rarity = body?.rarity ?? meta.submittedRarity;
    if (!RARITIES.includes(rarity)) throw new HttpError(400, "Pick a rarity from COMMON to LEGENDARY.");
    const version = body?.version ?? 1;
    if (!Number.isInteger(version) || version < 1 || version > 999) throw new HttpError(400, "The version must be a whole number from 1 to 999.");
    if (approving.has(id)) throw new HttpError(409, "This adventure is already being converted.");
    approving.add(id);
    try {
      const dir = path.join(submissionsDir, id);
      const at = new Date(now()).toISOString();
      if (!convert) {
        const next = { ...meta, status: "approved", rarity, version, decidedAt: at, note: "" };
        delete next.pulledAt;
        delete next.staging;
        await writeJson(metaFile(id), next);
        return [200, { meta: next, report: null }];
      }
      const adv = JSON.parse(await fs.readFile(path.join(dir, "adventure.json"), "utf8"));
      adv.meta.rarity = rarity;
      const copy = path.join(dir, "approved.adventure.json");
      await fs.writeFile(copy, JSON.stringify(adv));
      const out = path.join(stagingDir, id);
      const work = `${out}.work`;
      await fs.rm(work, { recursive: true, force: true });
      await fs.mkdir(work, { recursive: true });
      const result = await convert({ file: copy, outDir: work, version });
      const report = { ok: !!result.ok, code: result.code ?? null, rarity, version, at, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
      await writeJson(path.join(dir, "convert.json"), report);
      if (!result.ok) {
        await fs.rm(work, { recursive: true, force: true });
        const message = (result.stderr || result.stdout || "The converter failed.").trim();
        throw new HttpError(422, `The converter refused this adventure: ${message}`, { report });
      }
      await fs.rm(out, { recursive: true, force: true });
      await fs.rename(work, out);
      const next = { ...meta, status: "approved", rarity, version, decidedAt: at, staging: path.relative(dataDir, out).split(path.sep).join("/"), note: "" };
      delete next.pulledAt;
      await writeJson(metaFile(id), next);
      return [200, { meta: next, report }];
    } finally {
      approving.delete(id);
    }
  }

  async function pulled(id) {
    const meta = await readMeta(id);
    if (meta.status !== "approved") throw new HttpError(409, "Only approved submissions can be marked as pulled.");
    const next = { ...meta, pulledAt: new Date(now()).toISOString() };
    await writeJson(metaFile(id), next);
    return [200, { meta: next }];
  }

  async function reject(req, id) {
    const meta = await readMeta(id);
    const { value: body } = await readJson(req);
    const note = typeof body?.note === "string" ? body.note.trim() : "";
    if (!note) throw new HttpError(400, "Write a short note to the author.");
    if (note.length > 500) throw new HttpError(400, "Keep the note under 500 characters.");
    const next = { ...meta, status: "rejected", rarity: null, decidedAt: new Date(now()).toISOString(), note };
    delete next.staging;
    delete next.pulledAt;
    await writeJson(metaFile(id), next);
    return [200, { meta: next }];
  }

  async function route(req, url) {
    const parts = url.pathname.split("/").filter(Boolean);
    const method = req.method;
    if (parts[0] !== "api") throw new HttpError(404, "Not found.");
    if (parts[1] === "health" && method === "GET") return [200, { ok: true }];
    if (parts[1] === "submissions") {
      if (parts.length === 2 && method === "POST") return submit(req);
      if (parts.length === 4 && parts[3] === "status" && method === "GET") {
        const m = await readMeta(parts[2]);
        return [200, { status: m.status, note: m.status === "rejected" ? m.note : "" }];
      }
    }
    if (parts[1] === "admin") {
      requireAdmin(req);
      if (parts[2] === "submissions") {
        if (parts.length === 3 && method === "GET") return list(url);
        if (parts.length === 4 && method === "GET") return getOne(parts[3]);
        if (parts.length === 5 && method === "POST" && parts[4] === "approve") return approve(req, parts[3]);
        if (parts.length === 5 && method === "POST" && parts[4] === "reject") return reject(req, parts[3]);
        if (parts.length === 5 && method === "POST" && parts[4] === "pulled") return pulled(parts[3]);
      }
    }
    throw new HttpError(404, "Not found.");
  }

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    const headers = { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", Vary: "Origin" };
    const send = (status, body, extra = {}) => {
      res.writeHead(status, { ...headers, ...extra });
      res.end(JSON.stringify(body));
    };
    try {
      let cors = {};
      if (origin !== undefined) {
        if (!originAllowed(origins, origin)) throw new HttpError(403, "This origin is not allowed.");
        cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "600" };
      }
      if (req.method === "OPTIONS") {
        res.writeHead(204, { ...headers, ...cors });
        res.end();
        return;
      }
      Object.assign(headers, cors);
      const url = new URL(req.url ?? "/", "http://localhost");
      const [status, body] = await route(req, url);
      send(status, body);
    } catch (e) {
      if (e instanceof HttpError) {
        send(e.status, { error: e.message, ...e.extra }, e.status === 413 ? { Connection: "close" } : {});
      } else {
        console.error(e);
        send(500, { error: "Something went wrong on the server." });
      }
    }
  });
  server.requestTimeout = 30_000;
  return server;
}

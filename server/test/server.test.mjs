import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "../app.mjs";
import { runConverter } from "../convert.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const sample = path.resolve(here, "..", "..", "tools", "samples", "lever-cellar.adventure.json");
const TOKEN = "test-token-123";

function adventure(patch = {}) {
  const base = {
    format: "earthforge-adventure",
    version: 1,
    meta: { name: "Test Cellar", author: "Tester", rarity: "RARE", description: "", license: "CC-BY-SA-4.0" },
    plate: { preset: "small", ring: [12, 12], opening: [4, 4], depth: 13, height: 16, ground: "grass" },
    blocks: { palette: ["minecraft:stone"], cells: [[0, -1, 0, 0]] },
    chest: { pos: [0, -3, 0], cover: "" },
    mobs: [],
    start: [],
    rules: [],
  };
  return structuredClone({ ...base, ...patch, meta: { ...base.meta, ...patch.meta }, plate: { ...base.plate, ...patch.plate } });
}

async function boot(options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "earthforge-srv-"));
  const calls = [];
  const convert = options.convert !== undefined ? options.convert : (async (args) => {
    calls.push(args);
    const adv = JSON.parse(fs.readFileSync(args.file, "utf8"));
    fs.mkdirSync(path.join(args.outDir, "slug"), { recursive: true });
    fs.writeFileSync(path.join(args.outDir, "slug", "report.md"), `rarity ${adv.meta.rarity}`);
    return { ok: true, code: 0, stdout: `ok: ${args.outDir}`, stderr: "" };
  });
  const server = createApp({ dataDir: dir, adminToken: TOKEN, convert, ...options.app });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, { body, headers = {}, token } = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, headers: res.headers, json: await res.json().catch(() => null) };
  };
  return { server, dir, calls, call, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}

describe("submissions", () => {
  let s;
  before(async () => { s = await boot({ app: { submitLimit: 100 } }); });
  after(async () => { await s.close(); fs.rmSync(s.dir, { recursive: true, force: true }); });

  test("stores a valid submission", async () => {
    const r = await s.call("POST", "/api/submissions", { body: adventure() });
    assert.equal(r.status, 201);
    assert.match(r.json.id, /^[0-9a-f]{16}$/);
    const meta = JSON.parse(fs.readFileSync(path.join(s.dir, "submissions", r.json.id, "meta.json"), "utf8"));
    assert.equal(meta.status, "new");
    assert.equal(meta.submittedRarity, "RARE");
    assert.equal(meta.author, "Tester");
    assert.ok(meta.receivedAt);
    assert.ok(fs.existsSync(path.join(s.dir, "submissions", r.json.id, "adventure.json")));
  });

  const bad = {
    "wrong format": () => ({ format: "other" }),
    "wrong version": () => ({ version: 2 }),
    "missing license": () => ({ meta: { license: undefined } }),
    "other license": () => ({ meta: { license: "MIT" } }),
    "missing author": () => ({ meta: { author: "  " } }),
    "bad rarity": () => ({ meta: { rarity: "MYTHIC" } }),
    "long name": () => ({ meta: { name: "x".repeat(49) } }),
    "plate size": () => ({ plate: { ring: [14, 14] } }),
    "odd hole": () => ({ plate: { opening: [5, 5] } }),
    "hole too big": () => ({ plate: { ring: [12, 12], opening: [10, 10] } }),
    "depth": () => ({ plate: { depth: 40 } }),
    "height": () => ({ plate: { height: 0 } }),
    "palette not array": () => ({ blocks: { palette: "stone", cells: [] } }),
    "palette injection": () => ({ blocks: { palette: ["minecraft:stone\"; rm"], cells: [] } }),
    "cell index": () => ({ blocks: { palette: ["minecraft:stone"], cells: [[0, 0, 0, 3]] } }),
    "cell outside": () => ({ blocks: { palette: ["minecraft:stone"], cells: [[99, 0, 0, 0]] } }),
    "too many mobs": () => ({ mobs: Array.from({ length: 65 }, () => ({ id: "minecraft:pig", pos: [0, 1, 0], yaw: 0 })) }),
    "bad mob": () => ({ mobs: [{ id: "minecraft:pig", pos: [0, 1], yaw: 0 }] }),
    "rules not array": () => ({ rules: {} }),
  };
  for (const [name, patch] of Object.entries(bad)) {
    test(`rejects ${name}`, async () => {
      const r = await s.call("POST", "/api/submissions", { body: adventure(patch()) });
      assert.equal(r.status, 422, JSON.stringify(r.json));
      assert.ok(r.json.error);
    });
  }

  test("rejects invalid JSON", async () => {
    const r = await s.call("POST", "/api/submissions", { body: "{nope" });
    assert.equal(r.status, 400);
  });

  test("rejects a body over 2 MB", async () => {
    const r = await s.call("POST", "/api/submissions", { body: adventure({ meta: { description: "x".repeat(2 * 1024 * 1024) } }) });
    assert.equal(r.status, 413);
  });

  test("public status shows the note only after a rejection", async () => {
    const { json } = await s.call("POST", "/api/submissions", { body: adventure() });
    let r = await s.call("GET", `/api/submissions/${json.id}/status`);
    assert.deepEqual(r.json, { status: "new", note: "" });
    await s.call("POST", `/api/admin/submissions/${json.id}/reject`, { token: TOKEN, body: { note: "Move the chest." } });
    r = await s.call("GET", `/api/submissions/${json.id}/status`);
    assert.deepEqual(r.json, { status: "rejected", note: "Move the chest." });
    r = await s.call("GET", "/api/submissions/..%2f..%2fetc/status");
    assert.equal(r.status, 404);
  });
});

describe("rate limit", () => {
  test("limits submissions per address", async () => {
    const s = await boot({ app: { submitLimit: 2 } });
    try {
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 201);
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 201);
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 429);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });

  test("the window expires", async () => {
    let t = 1_000_000;
    const s = await boot({ app: { submitLimit: 1, submitWindowMs: 1000, now: () => t } });
    try {
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 201);
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 429);
      t += 1500;
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 201);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });
});

describe("auth", () => {
  test("admin routes need the token", async () => {
    const s = await boot();
    try {
      assert.equal((await s.call("GET", "/api/admin/submissions")).status, 401);
      assert.equal((await s.call("GET", "/api/admin/submissions", { token: "nope" })).status, 401);
      assert.equal((await s.call("GET", "/api/admin/submissions", { token: TOKEN + "x" })).status, 401);
      assert.equal((await s.call("GET", "/api/admin/submissions", { token: TOKEN })).status, 200);
      assert.equal((await s.call("GET", "/api/admin/submissions", { headers: { Authorization: TOKEN } })).status, 401);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });

  test("the admin API is off without a configured token", async () => {
    const s = await boot({ app: { adminToken: "" } });
    try {
      assert.equal((await s.call("GET", "/api/admin/submissions", { token: "" })).status, 404);
      assert.equal((await s.call("GET", "/api/admin/submissions", { token: "anything" })).status, 404);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });

  test("repeated wrong tokens get throttled", async () => {
    const s = await boot({ app: { authFailLimit: 3 } });
    try {
      for (let i = 0; i < 3; i++) assert.equal((await s.call("GET", "/api/admin/submissions", { token: "bad" })).status, 401);
      assert.equal((await s.call("GET", "/api/admin/submissions", { token: "bad" })).status, 429);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });
});

describe("cors", () => {
  let s;
  before(async () => { s = await boot({ app: { submitLimit: 100 } }); });
  after(async () => { await s.close(); fs.rmSync(s.dir, { recursive: true, force: true }); });

  test("allows the Pages origin and localhost", async () => {
    for (const origin of ["https://jensfoghable.github.io", "http://localhost:5173", "http://127.0.0.1:4173"]) {
      const r = await s.call("OPTIONS", "/api/submissions", { headers: { Origin: origin, "Access-Control-Request-Method": "POST" } });
      assert.equal(r.status, 204, origin);
      assert.equal(r.headers.get("access-control-allow-origin"), origin);
    }
  });

  test("refuses other origins, including look-alikes", async () => {
    for (const origin of ["https://evil.example", "https://jensfoghable.github.io.evil.example", "http://localhost.evil.example:80", "http://localhost:80a"]) {
      const pre = await s.call("OPTIONS", "/api/submissions", { headers: { Origin: origin } });
      assert.equal(pre.status, 403, origin);
      assert.equal(pre.headers.get("access-control-allow-origin"), null);
      const post = await s.call("POST", "/api/submissions", { body: adventure(), headers: { Origin: origin } });
      assert.equal(post.status, 403, origin);
    }
    assert.equal(fs.existsSync(path.join(s.dir, "submissions")), false);
  });

  test("a configured list replaces the defaults", async () => {
    const t = await boot({ app: { origins: ["https://example.org"] } });
    try {
      assert.equal((await t.call("OPTIONS", "/api/submissions", { headers: { Origin: "https://example.org" } })).status, 204);
      assert.equal((await t.call("OPTIONS", "/api/submissions", { headers: { Origin: "http://localhost:5173" } })).status, 403);
    } finally {
      await t.close();
      fs.rmSync(t.dir, { recursive: true, force: true });
    }
  });
});

describe("admin flow", () => {
  let s;
  before(async () => { s = await boot({ app: { submitLimit: 100 } }); });
  after(async () => { await s.close(); fs.rmSync(s.dir, { recursive: true, force: true }); });
  const admin = (method, p, body) => s.call(method, `/api/admin${p}`, { token: TOKEN, body });
  const submit = async (patch) => (await s.call("POST", "/api/submissions", { body: adventure(patch) })).json.id;

  test("lists, filters and fetches", async () => {
    const a = await submit({ meta: { name: "Alpha", rarity: "COMMON" } });
    const b = await submit({ meta: { name: "Beta", rarity: "EPIC" } });
    const all = (await admin("GET", "/submissions")).json.items.map((i) => i.id);
    assert.ok(all.includes(a) && all.includes(b));
    const epic = (await admin("GET", "/submissions?rarity=EPIC")).json.items;
    assert.ok(epic.length >= 1 && epic.every((i) => i.submittedRarity === "EPIC"));
    assert.equal((await admin("GET", "/submissions?status=bogus")).status, 400);
    const one = await admin("GET", `/submissions/${a}`);
    assert.equal(one.json.adventure.meta.name, "Alpha");
    assert.equal(one.json.meta.status, "new");
    assert.equal((await admin("GET", "/submissions/..%2f..%2fpackage")).status, 404);
    assert.equal((await admin("GET", "/submissions/0123456789abcdef")).status, 404);
  });

  test("approve in another rarity converts a copy and leaves the original alone", async () => {
    const id = await submit({ meta: { name: "Moved", rarity: "RARE" } });
    const r = await admin("POST", `/submissions/${id}/approve`, { rarity: "UNCOMMON" });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.meta.status, "approved");
    assert.equal(r.json.meta.rarity, "UNCOMMON");
    assert.equal(r.json.report.ok, true);
    const call = s.calls.at(-1);
    assert.equal(call.version, 1);
    assert.equal(JSON.parse(fs.readFileSync(call.file, "utf8")).meta.rarity, "UNCOMMON");
    assert.equal(path.basename(call.file), "approved.adventure.json");
    const original = JSON.parse(fs.readFileSync(path.join(s.dir, "submissions", id, "adventure.json"), "utf8"));
    assert.equal(original.meta.rarity, "RARE");
    assert.equal(fs.readFileSync(path.join(s.dir, "staging", id, "slug", "report.md"), "utf8"), "rarity UNCOMMON");
    const got = await admin("GET", `/submissions/${id}`);
    assert.equal(got.json.meta.status, "approved");
    assert.equal(got.json.report.ok, true);
  });

  test("approve defaults to the submitted rarity and rejects a bad one", async () => {
    const id = await submit({ meta: { rarity: "EPIC" } });
    assert.equal((await admin("POST", `/submissions/${id}/approve`, { rarity: "MYTHIC" })).status, 400);
    assert.equal((await admin("POST", `/submissions/${id}/approve`, { version: 0 })).status, 400);
    const r = await admin("POST", `/submissions/${id}/approve`, {});
    assert.equal(r.json.meta.rarity, "EPIC");
  });

  test("a converter refusal is reported and the submission stays as it was", async () => {
    const t = await boot({ convert: async () => ({ ok: false, code: 1, stdout: "", stderr: "refused: the adventure has no chest\n" }), app: { submitLimit: 100 } });
    try {
      const id = (await t.call("POST", "/api/submissions", { body: adventure() })).json.id;
      const r = await t.call("POST", `/api/admin/submissions/${id}/approve`, { token: TOKEN, body: { rarity: "RARE" } });
      assert.equal(r.status, 422);
      assert.match(r.json.error, /refused: the adventure has no chest/);
      assert.equal(r.json.report.ok, false);
      const got = await t.call("GET", `/api/admin/submissions/${id}`, { token: TOKEN });
      assert.equal(got.json.meta.status, "new");
      assert.equal(fs.existsSync(path.join(t.dir, "staging", id)), false);
    } finally {
      await t.close();
      fs.rmSync(t.dir, { recursive: true, force: true });
    }
  });

  test("without a converter, approve only records the decision", async () => {
    const t = await boot({ convert: null, app: { submitLimit: 100, convert: null } });
    try {
      const id = (await t.call("POST", "/api/submissions", { body: adventure() })).json.id;
      const r = await t.call("POST", `/api/admin/submissions/${id}/approve`, { token: TOKEN, body: { rarity: "EPIC" } });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.meta.status, "approved");
      assert.equal(r.json.meta.rarity, "EPIC");
      assert.equal(r.json.report, null);
      assert.equal(fs.existsSync(path.join(t.dir, "staging")), false);
      assert.equal(fs.existsSync(path.join(t.dir, "submissions", id, "approved.adventure.json")), false);
    } finally {
      await t.close();
      fs.rmSync(t.dir, { recursive: true, force: true });
    }
  });

  test("pulled marks an approved submission once it is fetched", async () => {
    const id = await submit({});
    assert.equal((await admin("POST", `/submissions/${id}/pulled`, {})).status, 409);
    await admin("POST", `/submissions/${id}/approve`, {});
    const r = await admin("POST", `/submissions/${id}/pulled`, {});
    assert.equal(r.status, 200);
    assert.ok(r.json.meta.pulledAt);
    assert.equal((await admin("GET", "/submissions?status=approved")).json.items.find((i) => i.id === id).pulledAt, r.json.meta.pulledAt);
    await admin("POST", `/submissions/${id}/approve`, { rarity: "COMMON" });
    assert.equal((await admin("GET", `/submissions/${id}`)).json.meta.pulledAt, undefined);
  });

  test("reject needs a note and keeps it", async () => {
    const id = await submit({});
    assert.equal((await admin("POST", `/submissions/${id}/reject`, { note: "  " })).status, 400);
    assert.equal((await admin("POST", `/submissions/${id}/reject`, { note: "x".repeat(501) })).status, 400);
    const r = await admin("POST", `/submissions/${id}/reject`, { note: "The chest is easy to miss." });
    assert.equal(r.status, 200);
    assert.equal(r.json.meta.status, "rejected");
    const meta = JSON.parse(fs.readFileSync(path.join(s.dir, "submissions", id, "meta.json"), "utf8"));
    assert.equal(meta.note, "The chest is easy to miss.");
    assert.equal((await admin("GET", "/submissions?status=rejected")).json.items.some((i) => i.id === id), true);
  });

  test("admin writes need the token too", async () => {
    const id = await submit({});
    assert.equal((await s.call("POST", `/api/admin/submissions/${id}/reject`, { body: { note: "x" } })).status, 401);
    assert.equal((await s.call("POST", `/api/admin/submissions/${id}/approve`, { body: {} })).status, 401);
  });
});

const python = spawnSync(process.platform === "win32" ? "python" : "python3", ["--version"], { encoding: "utf8" });
describe("real converter", { skip: python.status !== 0 || !fs.existsSync(sample) ? "python or the sample is not available" : false }, () => {
  test("approves lever-cellar as UNCOMMON and stages the output", { timeout: 240000 }, async () => {
    const s = await boot({ convert: runConverter, app: { submitLimit: 100 } });
    try {
      const adv = JSON.parse(fs.readFileSync(sample, "utf8"));
      adv.meta.license = "CC-BY-SA-4.0";
      adv.meta.rarity = "RARE";
      const sub = await s.call("POST", "/api/submissions", { body: adv });
      assert.equal(sub.status, 201, JSON.stringify(sub.json));
      const r = await s.call("POST", `/api/admin/submissions/${sub.json.id}/approve`, { token: TOKEN, body: { rarity: "UNCOMMON" } });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.report.ok, true);
      const staged = path.join(s.dir, "staging", sub.json.id);
      const folder = fs.readdirSync(staged)[0];
      const files = fs.readdirSync(path.join(staged, folder));
      assert.ok(files.some((f) => f.endsWith(".zip")));
      assert.ok(files.includes("pool-entry.json"));
      const pool = JSON.parse(fs.readFileSync(path.join(staged, folder, "pool-entry.json"), "utf8"));
      assert.match(pool.file, /^uncommon\//);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });
});

describe("storage cap", () => {
  test("refuses new submissions once the cap is reached", async () => {
    const s = await boot({ app: { submitLimit: 100, maxSubmissions: 2 } });
    try {
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 201);
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 201);
      assert.equal((await s.call("POST", "/api/submissions", { body: adventure() })).status, 503);
    } finally {
      await s.close();
      fs.rmSync(s.dir, { recursive: true, force: true });
    }
  });
});

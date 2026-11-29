import "./style.css";
import "./admin.css";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RARITY_COLOR, Rarity } from "./blocks";
import { checkFile } from "./file";
import { GLYPH, ICON, mark } from "./icons";
import { Playtest } from "./play";
import { toDefinition, validate } from "./rules";
import { Stage } from "./stage";
import { Adventure, World } from "./world";

type Status = "new" | "approved" | "rejected";

interface Meta {
  id: string;
  status: Status;
  name: string;
  author: string;
  submittedRarity: Rarity;
  rarity: Rarity | null;
  receivedAt: string;
  plate: { ring: [number, number]; opening: [number, number] };
  note: string;
  version?: number;
  decidedAt?: string;
  pulledAt?: string;
}

interface Report {
  ok: boolean;
  rarity: Rarity;
  stdout: string;
  stderr: string;
}

const RARITIES: Rarity[] = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"];
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const rarityChip = (r: Rarity | null) => (r && RARITY_COLOR[r] ? `<span class="chip" style="--c:${RARITY_COLOR[r]}">${cap(r)}</span>` : "");
const statusChip = (s: Status) => `<span class="chip st-${esc(s)}">${esc(s)}</span>`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const store = {
  get: (k: string) => { try { return sessionStorage.getItem(k) ?? ""; } catch { return ""; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { } },
  del: (k: string) => { try { sessionStorage.removeItem(k); } catch { } },
};
const DEFAULT_API = ((import.meta.env.VITE_ADMIN_API as string | undefined) ?? "http://localhost:8787").trim();
let token = store.get("earthforge-admin:token");
let apiBase = store.get("earthforge-admin:api") || DEFAULT_API;

const app = $("#app");
app.classList.add("admin");
app.innerHTML = `
<header class="top">
  <div class="brand">${mark()}<span class="brand-name">Adventure Builder</span></div>
  <span class="top-title">Review</span>
  <div class="top-actions">
    <button id="btn-refresh" type="button" class="quiet">Refresh</button>
    <button id="btn-signout" type="button" class="quiet">Sign out</button>
    <button id="btn-test" type="button" class="primary" disabled>${ICON.play}Test it</button>
  </div>
</header>
<aside class="left">
  <div class="filters">
    <label class="field"><span>Rarity</span><select id="f-rarity"><option value="">All</option>${RARITIES.map((r) => `<option value="${r}">${cap(r)}</option>`).join("")}</select></label>
    <label class="field"><span>Status</span><select id="f-status"><option value="">All</option><option value="new">New</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label>
  </div>
  <ul id="subs" class="subs"></ul>
</aside>
<main class="view" id="view"></main>
<aside class="right"><div id="detail" class="panel"></div></aside>
<footer class="bottom">
  <div class="cut"><label for="cut">Layer</label><input id="cut" type="range" step="1" disabled><span id="cut-val" class="mono"></span></div>
  <span class="hint">Orbit with the left mouse button, pan with the middle, zoom with the wheel.</span>
</footer>
<div id="login" class="start" hidden></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
`;

const stage = new Stage($("#view"));
const controls = new OrbitControls(stage.camera, stage.renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.15;
controls.zoomToCursor = true;

let items: Meta[] = [];
let selected: { meta: Meta; adv: Adventure | null; world: World | null; report: Report | null; error: string } | null = null;
let cutY: number | null = null;
let playing: Playtest | null = null;
let busy = false;
let decisionMsg: { kind: "ok" | "bad"; text: string } | null = null;

function toast(text: string) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout((t as unknown as { _t: number })._t);
  (t as unknown as { _t: number })._t = window.setTimeout(() => t.classList.remove("show"), 2200);
}

class AuthError extends Error { }

async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiBase.replace(/\/+$/, "") + path, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${token}`, ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new Error(`Could not reach ${apiBase}. Is the server running, and is this page's origin allowed?`);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AuthError("That token was not accepted.");
  if (!res.ok) throw Object.assign(new Error(data.error ?? `The server answered ${res.status}.`), { data });
  return data as T;
}

function queryString(): string {
  const p = new URLSearchParams();
  const r = $<HTMLSelectElement>("#f-rarity").value;
  const s = $<HTMLSelectElement>("#f-status").value;
  if (r) p.set("rarity", r);
  if (s) p.set("status", s);
  const q = p.toString();
  return q ? `?${q}` : "";
}

function showLogin(message = "") {
  stopPlay();
  const l = $("#login");
  l.hidden = false;
  l.innerHTML = `
  <div class="start-card login-card">
    <div class="start-head">${mark(40)}<div><h1>Review adventures</h1><p class="lead">Sign in with the admin token. It is kept in this tab only and forgotten when you close it.</p></div></div>
    <form id="login-form">
      <label class="field"><span>Server address</span><input id="l-api" type="url" required value="${esc(apiBase)}" autocomplete="off"></label>
      <label class="field"><span>Admin token</span><input id="l-token" type="password" required autocomplete="off" autofocus></label>
      ${message ? `<p class="msg bad" role="alert">${esc(message)}</p>` : ""}
      <div class="row"><button type="submit" class="primary">Sign in</button></div>
    </form>
  </div>`;
  $<HTMLFormElement>("#login-form").onsubmit = async (e) => {
    e.preventDefault();
    apiBase = $<HTMLInputElement>("#l-api").value.trim();
    token = $<HTMLInputElement>("#l-token").value;
    store.set("earthforge-admin:api", apiBase);
    store.set("earthforge-admin:token", token);
    l.hidden = true;
    await loadList();
  };
}

function signOut() {
  token = "";
  store.del("earthforge-admin:token");
  items = [];
  selected = null;
  renderList();
  renderDetail();
  clearView();
  showLogin();
}

async function loadList() {
  try {
    items = (await api<{ items: Meta[] }>("/api/admin/submissions" + queryString())).items;
  } catch (e) {
    if (e instanceof AuthError) { token = ""; store.del("earthforge-admin:token"); showLogin(e.message); return; }
    items = [];
    $("#subs").innerHTML = `<li class="empty">${esc((e as Error).message)}</li>`;
    return;
  }
  renderList();
}

function renderList() {
  const ul = $("#subs");
  if (!items.length) { ul.innerHTML = `<li class="empty">${token ? "No submissions match." : ""}</li>`; return; }
  ul.innerHTML = items.map((m) => `<li><button type="button" data-id="${esc(m.id)}" aria-current="${selected?.meta.id === m.id}">
    <span class="nm">${esc(m.name)}</span><span class="by">by ${esc(m.author)} · ${esc(when(m.receivedAt))}</span>
    <span class="line">${rarityChip(m.submittedRarity)}${statusChip(m.status)}${m.status === "approved" && m.rarity && m.rarity !== m.submittedRarity ? `<span class="muted mono">as ${esc(cap(m.rarity))}</span>` : ""}</span></button></li>`).join("");
}

async function open(id: string) {
  stopPlay();
  decisionMsg = null;
  try {
    const got = await api<{ meta: Meta; adventure: Adventure; report: Report | null }>(`/api/admin/submissions/${encodeURIComponent(id)}`);
    let adv: Adventure | null = got.adventure;
    let world: World | null = null;
    let error = "";
    try {
      checkFile(adv);
      world = World.fromCells(adv.plate, adv.blocks);
    } catch (e) {
      error = (e as Error).message;
      adv = null;
    }
    selected = { meta: got.meta, adv, world, report: got.report, error };
  } catch (e) {
    if (e instanceof AuthError) { showLogin(e.message); return; }
    toast((e as Error).message);
    return;
  }
  renderList();
  renderDetail();
  showAdventure();
}

function clearView() {
  stage.rebuild(new World({ preset: "", ring: [12, 12], opening: [4, 4], depth: 4, height: 1, ground: "" }), null);
  stage.showMobs([], null);
  stage.showChest(null, "COMMON", false);
  $("#btn-test").toggleAttribute("disabled", true);
  $<HTMLInputElement>("#cut").disabled = true;
  $("#cut-val").textContent = "";
}

function drawStage() {
  const s = selected!;
  stage.rebuild(s.world!, cutY, cutY !== null && cutY < 0 ? 0 : 0.35);
  stage.showMobs(s.adv!.mobs, cutY);
  const hidden = s.adv!.rules.some((r) => r.then.some((a) => "chest" in a));
  stage.showChest(s.adv!.chest && (cutY === null || s.adv!.chest.pos[1] <= cutY) ? s.adv!.chest.pos : null, s.adv!.meta.rarity, hidden);
}

function showAdventure() {
  const s = selected;
  if (!s?.adv || !s.world) { clearView(); return; }
  cutY = null;
  const cut = $<HTMLInputElement>("#cut");
  cut.disabled = false;
  cut.min = String(s.world.minY);
  cut.max = String(s.world.maxY);
  cut.value = String(s.world.maxY);
  $("#cut-val").textContent = "all";
  $("#btn-test").toggleAttribute("disabled", !s.adv.chest);
  drawStage();
  const r = Math.max(s.world.W, s.world.D);
  stage.camera.position.set(r * 1.1, r * 0.9 + 4, r * 1.3);
  controls.target.set(0, -2, 0);
  controls.update();
}

function startPlay() {
  const s = selected;
  if (playing || !s?.adv || !s.world || !s.adv.chest) return;
  document.body.classList.add("playing");
  controls.enabled = false;
  playing = new Playtest(stage, s.adv, s.world, $("#view"), () => {
    playing = null;
    document.body.classList.remove("playing");
    controls.enabled = true;
    drawStage();
  });
}

function stopPlay() {
  if (playing) (playing as unknown as { stop(): void }).stop();
}

function renderDetail() {
  const d = $("#detail");
  const s = selected;
  if (!s) { d.innerHTML = `<p class="pending">Pick a submission on the left.</p>`; return; }
  const m = s.meta;
  const [rw, rd] = m.plate.ring;
  const [ow, oh] = m.plate.opening;
  const issues = s.adv && s.world ? validate(s.adv, s.world) : [];
  const errors = issues.filter((i) => i.level === "error").length;
  const list = issues.map((i) => `<li class="${i.level}">${i.level === "error" ? GLYPH.alert : GLYPH.eye}<span>${esc(i.text)}</span></li>`).join("");
  const chosen = m.rarity ?? m.submittedRarity;
  const rep = s.report;
  d.innerHTML = `
  <section class="detail-head">
    <h2>${esc(m.name)}</h2>
    <div class="line chips">${rarityChip(m.submittedRarity)}${statusChip(m.status)}</div>
    <dl class="facts">
      <dt>Author</dt><dd>${esc(m.author)}</dd>
      <dt>Received</dt><dd>${esc(when(m.receivedAt))}</dd>
      <dt>Submitted as</dt><dd>${esc(cap(m.submittedRarity))}</dd>
      <dt>Plate</dt><dd>${rw}×${rd}, hole ${ow}×${oh}</dd>
      ${m.status === "approved" ? `<dt>Approved as</dt><dd>${esc(cap(m.rarity ?? m.submittedRarity))}</dd><dt>Pulled home</dt><dd>${m.pulledAt ? esc(when(m.pulledAt)) : "not yet"}</dd>` : ""}
      ${m.status === "rejected" ? `<dt>Note sent</dt><dd>${esc(m.note)}</dd>` : ""}
    </dl>
    ${s.adv?.meta.description ? `<p class="desc">${esc(s.adv.meta.description)}</p>` : ""}
  </section>
  ${s.error ? `<p class="msg bad" role="alert">This file does not load in the viewer: ${esc(s.error)}</p>` : ""}
  <section><h3>Checks</h3>
    ${s.adv ? (errors ? `<p class="muted">${errors} thing${errors === 1 ? "" : "s"} the author should fix.</p>` : `<p class="muted">${issues.length ? "Nothing blocking, a few notes." : "Everything checks out."}</p>`) : ""}
    ${issues.length ? `<ul class="issues">${list}</ul>` : ""}
  </section>
  <section class="decision"><h3>Decision</h3>
    <div class="field"><span>Rarity to approve as</span><div class="rarity-pick">${RARITIES.map((r) => `<label style="--c:${RARITY_COLOR[r]}"><input type="radio" name="rarity" value="${r}" ${r === chosen ? "checked" : ""}><span>${cap(r)}</span></label>`).join("")}</div></div>
    <div class="row"><button type="button" id="approve" class="primary" ${busy ? "disabled" : ""}>Approve</button></div>
    <label class="field"><span>Or reject, with a short note to the author</span><textarea id="note" maxlength="500" placeholder="What to change before sending it again">${m.status === "rejected" ? esc(m.note) : ""}</textarea></label>
    <div class="row"><button type="button" id="reject" ${busy ? "disabled" : ""}>Reject</button></div>
    ${decisionMsg ? `<p class="msg ${decisionMsg.kind}" role="status">${esc(decisionMsg.text)}</p>` : ""}
  </section>
  ${rep ? `<section><h3>Converter</h3><pre class="code">${esc(rep.ok ? rep.stdout : rep.stderr || rep.stdout)}</pre></section>` : ""}
  ${s.adv ? `<details><summary>What the server gets</summary><pre class="code">${esc(JSON.stringify(toDefinition(s.adv, "<template id>", 0), null, 2))}</pre><p class="muted">Heights are from the ground (0). The converter adds the plate's real height.</p></details>` : ""}`;
  $("#approve").onclick = () => decide("approve");
  $("#reject").onclick = () => decide("reject");
}

async function decide(kind: "approve" | "reject") {
  const s = selected;
  if (!s || busy) return;
  const id = s.meta.id;
  let body: unknown;
  if (kind === "approve") {
    const r = document.querySelector<HTMLInputElement>("input[name=rarity]:checked")?.value;
    body = { rarity: r };
  } else {
    const note = $<HTMLTextAreaElement>("#note").value.trim();
    if (!note) { decisionMsg = { kind: "bad", text: "Write a short note to the author first." }; renderDetail(); return; }
    body = { note };
  }
  busy = true;
  decisionMsg = { kind: "ok", text: kind === "approve" ? "Approving..." : "Rejecting..." };
  renderDetail();
  try {
    const res = await api<{ meta: Meta; report: Report | null }>(`/api/admin/submissions/${encodeURIComponent(id)}/${kind}`, { method: "POST", body });
    s.meta = res.meta;
    if (res.report) s.report = res.report;
    decisionMsg = kind === "approve"
      ? { kind: "ok", text: res.report ? `Approved as ${cap(res.meta.rarity!)} and staged for the next round.` : `Approved as ${cap(res.meta.rarity!)}. Pull it on the home machine to convert it.` }
      : { kind: "ok", text: "Rejected. The author can see the note." };
  } catch (e) {
    if (e instanceof AuthError) { busy = false; showLogin(e.message); return; }
    const err = e as Error & { data?: { report?: Report } };
    if (err.data?.report) s.report = err.data.report;
    decisionMsg = { kind: "bad", text: err.message };
  }
  busy = false;
  renderDetail();
  loadList();
}

$("#subs").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
  if (b) open(b.dataset.id!);
});
$("#f-rarity").onchange = loadList;
$("#f-status").onchange = loadList;
$("#btn-refresh").onclick = loadList;
$("#btn-signout").onclick = signOut;
$("#btn-test").onclick = startPlay;
$<HTMLInputElement>("#cut").oninput = (e) => {
  if (!selected?.world) return;
  const v = Number((e.target as HTMLInputElement).value);
  cutY = v >= selected.world.maxY ? null : v;
  $("#cut-val").textContent = cutY === null ? "all" : String(cutY);
  drawStage();
};

function loop() {
  requestAnimationFrame(loop);
  if (playing) return;
  controls.update();
  stage.render();
}

renderList();
renderDetail();
clearView();
loop();
if (token) loadList();
else showLogin();

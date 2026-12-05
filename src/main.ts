import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { BLOCKS, CATEGORIES, Category, MOBS, RARITY_COLOR, Rarity, info, paletteFor } from "./blocks";
import { leverCellar } from "./examples";
import { emberdeepKeep } from "./showcase";
import { LEGENDARY } from "./legendary";
import { ICON, GLYPH, chestArt, mark, mobFace } from "./icons";
import { facingFromDir, placements } from "./place";
import { checkFile } from "./file";
import { Playtest } from "./play";
import { toDefinition, validate } from "./rules";
import { Stage, cellBox, raycast, solidForPick } from "./stage";
import { textureSource } from "./textures";
import { buildPack, fetchMinecraft, savePack } from "./userpack";
import { formatState, parseState, prettyName, shortName } from "./state";
import { Action, Adventure, AIR, CellTest, DECK, GROUNDS, PRESETS, Rule, SOUNDS, Vec3, World, newAdventure } from "./world";

type Tool = "build" | "mine" | "pick" | "fill" | "chest" | "mob";
type Tab = "adventure" | "chest" | "mobs" | "rules" | "check";

interface Pick {
  label: string;
  kind: "block" | "space";
  done: (cell: Vec3) => void;
}

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const app = document.getElementById("app")!;
app.innerHTML = `
<header class="top">
  <div class="brand">${mark()}<span class="brand-name">Adventure Builder</span></div>
  <div class="title-wrap"><input id="adv-name" class="title-input" aria-label="Adventure name" maxlength="48"><span id="rarity-chip" class="chip"></span></div>
  <div class="top-actions">
    <div class="seg"><button id="btn-undo" type="button" class="icon-btn" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button><button id="btn-redo" type="button" class="icon-btn" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button></div>
    <button id="btn-new" type="button" class="quiet">${ICON.plus}New</button>
    <label class="btn quiet" for="file-open">${ICON.open}Open</label><input id="file-open" type="file" accept=".json,application/json" hidden>
    <button id="btn-export" type="button" class="quiet">${ICON.save}Save</button>
    <button id="btn-test" type="button" class="primary">${ICON.play}Test it</button>
  </div>
</header>
<aside class="left">
  <div class="tools" role="toolbar" aria-label="Tools">
    <button data-tool="build" type="button" title="Build (B)">${ICON.build}<span>Build</span><kbd>B</kbd></button>
    <button data-tool="mine" type="button" title="Remove (R)">${ICON.mine}<span>Remove</span><kbd>R</kbd></button>
    <button data-tool="fill" type="button" title="Fill a box (F)">${ICON.fill}<span>Fill</span><kbd>F</kbd></button>
    <button data-tool="pick" type="button" title="Pick a block (I)">${ICON.pick}<span>Pick</span><kbd>I</kbd></button>
    <button data-tool="chest" type="button" title="Place the chest (C)">${ICON.chest}<span>Chest</span><kbd>C</kbd></button>
    <button data-tool="mob" type="button" title="Place mobs (M)">${ICON.mob}<span>Mobs</span><kbd>M</kbd></button>
  </div>
  <input id="block-search" class="search" placeholder="Search blocks" aria-label="Search blocks">
  <div id="cats" class="cats"></div>
  <div id="palette" class="palette"></div>
  <div id="selected" class="selected"></div>
</aside>
<main class="view" id="view">
  <div id="banner" class="banner" hidden></div>
  <div id="hover" class="hover-info"></div>
  <div id="keys-pop" class="keys-pop" hidden></div>
  <div id="full-prompt" class="full-prompt" role="dialog" aria-label="Full screen" hidden></div>
</main>
<aside class="right">
  <nav class="tabs" id="tabs">
    <button data-tab="adventure" type="button">Adventure</button>
    <button data-tab="chest" type="button">Chest</button>
    <button data-tab="mobs" type="button">Mobs</button>
    <button data-tab="rules" type="button">Triggers</button>
    <button data-tab="check" type="button">Send</button>
  </nav>
  <div id="panel" class="panel"></div>
</aside>
<footer class="bottom">
  <div class="cut"><label for="cut">Layer</label>
  <input id="cut" type="range" step="1">
  <span id="cut-val" class="mono"></span>
  <div class="seg"><button id="cut-ground" type="button">Ground</button><button id="cut-all" type="button">All</button></div></div>
  <div class="seg"><button id="fly-toggle" type="button" title="Fly (Esc to stop)">${ICON.fly}Fly</button><button id="keys-btn" type="button">${ICON.keys}Keys</button><button id="full-btn" type="button" title="Full screen locks the keyboard, so Ctrl+W cannot close the tab">${ICON.full}Full screen</button></div>
  <span class="hint" id="hint"></span>
</footer>
<div id="start" class="start" hidden></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
`;

const stage = new Stage($("#view"));
const controls = new OrbitControls(stage.camera, stage.renderer.domElement);
controls.mouseButtons = { LEFT: null as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
controls.enableDamping = true;
controls.dampingFactor = 0.15;
controls.zoomToCursor = true;
controls.zoomSpeed = 1.4;

type FlyAction = "forward" | "back" | "left" | "right" | "up" | "down" | "slow";
const FLY_ACTIONS: { id: FlyAction; label: string }[] = [
  { id: "forward", label: "Forward" }, { id: "back", label: "Back" }, { id: "left", label: "Left" }, { id: "right", label: "Right" },
  { id: "up", label: "Up" }, { id: "down", label: "Down" }, { id: "slow", label: "Slower" },
];
const DEFAULT_KEYS: Record<FlyAction, string> = { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", up: "Space", down: "ControlLeft", slow: "ShiftLeft" };
const settings = (() => {
  const base = { keys: { ...DEFAULT_KEYS }, speed: 14 };
  try {
    const saved = JSON.parse(localStorage.getItem("adventure-builder:fly") ?? "null");
    if (saved?.keys) Object.assign(base.keys, saved.keys);
    if (typeof saved?.speed === "number") base.speed = Math.min(40, Math.max(2, saved.speed));
  } catch { }
  return base;
})();
function saveSettings() { try { localStorage.setItem("adventure-builder:fly", JSON.stringify(settings)); } catch { } }
const norm = (code: string) => code.replace(/Right$/, "Left");
const keyName = (code: string) => !code ? "none" : code.replace(/^Key/, "").replace(/^Digit/, "").replace(/Left$/, "").replace(/^Control$/, "Ctrl").replace(/^Arrow/, "Arrow ");
const bound = (a: FlyAction) => settings.keys[a];
const actionOf = (code: string) => (Object.keys(settings.keys) as FlyAction[]).find((a) => settings.keys[a] === norm(code));

const fly = { on: false, yaw: 0, pitch: 0, keys: new Set<string>(), look: null as null | { x: number; y: number }, last: performance.now(), sprint: false, lastForward: 0 };

function updateHint() {
  const k = (a: FlyAction) => keyName(bound(a));
  $("#hint").textContent = fly.on
    ? `Flying: ${k("forward")}${k("left")}${k("back")}${k("right")} to move · ${k("up")} up · ${k("down")} down · ${k("slow")} slower · double-tap ${k("forward")} for faster · Right-drag to look · Middle-click copies a block · Esc to stop`
    : `${k("forward")}${k("left")}${k("back")}${k("right")} to fly · Right-drag to turn · Scroll zooms to the mouse · Middle-click copies a block · Middle-drag to move · Left click uses the tool`;
  $("#fly-toggle").classList.toggle("on", fly.on);
}

function enterFly() {
  if (fly.on || playing) return;
  fly.on = true;
  fullPrompt("fly");
  controls.enabled = false;
  const d = new THREE.Vector3();
  stage.camera.getWorldDirection(d);
  fly.yaw = Math.atan2(-d.x, -d.z);
  fly.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
  fly.last = performance.now();
  updateHint();
}

function leaveFly() {
  if (!fly.on) return;
  fly.on = false;
  fly.keys.clear();
  fly.look = null;
  const d = new THREE.Vector3();
  stage.camera.getWorldDirection(d);
  controls.target.copy(stage.camera.position).addScaledVector(d, 6);
  controls.enabled = true;
  controls.update();
  updateHint();
}

function flyStep() {
  const now = performance.now();
  const dt = Math.min(0.1, (now - fly.last) / 1000);
  fly.last = now;
  if (!fly.on) return;
  const cam = stage.camera;
  cam.rotation.set(fly.pitch, fly.yaw, 0, "YXZ");
  const held = (a: FlyAction) => !!bound(a) && fly.keys.has(bound(a));
  if (!held("forward")) fly.sprint = false;
  const speed = settings.speed * (held("slow") ? 0.3 : fly.sprint ? 2.2 : 1) * dt;
  const fwd = new THREE.Vector3(-Math.sin(fly.yaw), 0, -Math.cos(fly.yaw));
  const right = new THREE.Vector3(Math.cos(fly.yaw), 0, -Math.sin(fly.yaw));
  const move = new THREE.Vector3();
  if (held("forward")) move.add(fwd);
  if (held("back")) move.sub(fwd);
  if (held("right")) move.add(right);
  if (held("left")) move.sub(right);
  if (move.lengthSq()) move.normalize();
  if (held("up")) move.y += 1;
  if (held("down")) move.y -= 1;
  cam.position.addScaledVector(move, speed);
}

let adv: Adventure;
let world: World;
let tool: Tool = "build";
let tab: Tab = "adventure";
let block = "minecraft:stone_bricks";
let category: Category = "Stone";
let mob = "minecraft:zombie";
let cutY: number | null = null;
let pick: Pick | null = null;
let fillStart: Vec3 | null = null;
let editing: Rule | null = null;
let editingIndex = -1;
let playing: Playtest | null = null;
const undo: string[] = [];
const redo: string[] = [];
const hoverBox = cellBox("#ffffff", 0.95);
const ghost = cellBox("#5ee07a", 0.9, 0.02);
const fillBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#5ee07a", transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }));
const markers = new THREE.Group();
const INK = "#ff7a45";

function snapshot(): string {
  if (adv.chest && !adv.rules.some((r) => r.then.some((a) => "chest" in a))) adv.chest.cover = "";
  adv.blocks = world.toCells();
  return JSON.stringify(adv);
}

function load(a: Adventure, w?: World) {
  adv = a;
  world = w ?? World.fromCells(a.plate, a.blocks);
  undo.length = 0;
  redo.length = 0;
  cutY = null;
  editing = null;
  pick = null;
  fillStart = null;
  setupCut();
  frameCamera();
  refresh();
  renderPanel();
  renderTitle();
  save();
}

function commit() {
  if (sendState.kind === "ok" || sendState.kind === "error") sendState = { kind: "idle", text: "" };
  undo.push(lastState);
  if (undo.length > 120) undo.shift();
  redo.length = 0;
  lastState = snapshot();
  save();
  refresh();
}

let lastState = "";
let saveTimer = 0;
function save() {
  lastState = snapshot();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try { localStorage.setItem("adventure-builder:draft", lastState); } catch { }
  }, 300);
}

function restore(text: string) {
  const a = JSON.parse(text) as Adventure;
  adv = a;
  world = World.fromCells(a.plate, a.blocks);
  lastState = text;
  refresh();
  renderPanel();
  renderTitle();
  try { localStorage.setItem("adventure-builder:draft", text); } catch { }
}

function doUndo() { if (!undo.length) return; redo.push(lastState); restore(undo.pop()!); toast("Undone"); }
function doRedo() { if (!redo.length) return; undo.push(lastState); restore(redo.pop()!); toast("Redone"); }

function frameCamera() {
  leaveFly();
  const r = Math.max(world.W, world.D);
  stage.camera.position.set(r * 1.1, r * 0.9 + 4, r * 1.3);
  controls.target.set(0, -2, 0);
  controls.update();
}

if (import.meta.env.DEV) (window as unknown as { __view: unknown }).__view = (pos: [number, number, number], at: [number, number, number], clean = true) => {
  leaveFly();
  stage.camera.position.set(...pos);
  controls.target.set(...at);
  controls.update();
  if (clean) stage.overlay.clear();
};

function setupCut() {
  const c = $<HTMLInputElement>("#cut");
  c.min = String(world.minY);
  c.max = String(world.maxY);
  c.value = String(world.maxY);
  $("#cut-val").textContent = "all";
}

function refresh() {
  stage.rebuild(world, cutY, cutY !== null && cutY < 0 ? 0 : 0.35);
  stage.showMobs(adv.mobs, cutY);
  const chestHidden = adv.rules.some((r) => r.then.some((a) => "chest" in a));
  stage.showChest(adv.chest && (cutY === null || adv.chest.pos[1] <= cutY) ? adv.chest.pos : null, adv.meta.rarity, chestHidden);
  drawMarkers();
  stage.overlay.clear();
  stage.overlay.add(hoverBox, ghost, fillBox, markers);
}

const keySprites = new Map<string, THREE.SpriteMaterial>();
function keySprite(n: number): THREE.Sprite {
  const label = String(n);
  let mat = keySprites.get(label);
  if (!mat) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = INK;
    g.beginPath();
    g.arc(32, 32, 28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#1a0e08";
    g.font = "800 38px 'Big Shoulders Display', 'Arial Narrow', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, 32, 35);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false });
    keySprites.set(label, mat);
  }
  const s = new THREE.Sprite(mat);
  s.scale.set(0.62, 0.62, 1);
  s.renderOrder = 12;
  return s;
}

function drawMarkers() {
  markers.clear();
  const add = (p: Vec3, color: string, key?: number) => {
    const b = cellBox(color, 1, 0.03);
    b.position.set(p[0] + 0.5, p[1] + 0.5, p[2] + 0.5);
    markers.add(b);
    if (key) { const s = keySprite(key); s.position.set(p[0] + 0.5, p[1] + 1.25, p[2] + 0.5); markers.add(s); }
  };
  const rules = editing ? [editing] : adv.rules;
  rules.forEach((r, ri) => {
    const key = editing ? (editingIndex < 0 ? adv.rules.length + 1 : editingIndex + 1) : ri + 1;
    let first = true;
    const tag = () => { const k = first ? key : undefined; first = false; return k; };
    for (const c of r.when.blocks?.cells ?? []) add(c.pos, INK, tag());
    if (r.when.mobsCleared && r.when.mobsCleared !== true) {
      const [a, b] = r.when.mobsCleared.within;
      const lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])], hi = [Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1, Math.max(a[2], b[2]) + 1];
      const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])), new THREE.LineBasicMaterial({ color: "#ff6b6b", depthTest: false, toneMapped: false }));
      box.position.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
      box.renderOrder = 11;
      markers.add(box);
    }
    for (const a of r.then) {
      if ("setBlocks" in a) for (const c of a.setBlocks.cells) add(c.pos, "#8fd0ff", tag());
      if ("summon" in a) add(a.summon.pos.map(Math.floor) as Vec3, "#ff8a80", tag());
      if ("sound" in a) add(a.sound.pos.map(Math.floor) as Vec3, "#ffd166", tag());
    }
  });
}

function renderTitle() {
  $<HTMLInputElement>("#adv-name").value = adv.meta.name;
  const chip = $("#rarity-chip");
  chip.textContent = adv.meta.rarity.charAt(0) + adv.meta.rarity.slice(1).toLowerCase();
  chip.style.setProperty("--c", RARITY_COLOR[adv.meta.rarity]);
}

function toast(text: string) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout((t as unknown as { _t: number })._t);
  (t as unknown as { _t: number })._t = window.setTimeout(() => t.classList.remove("show"), 2200);
}

function setTool(t: Tool) {
  tool = t;
  fillStart = null;
  document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
  if (t === "mob" && tab !== "mobs") { tab = "mobs"; renderPanel(); }
  if (t === "chest" && tab !== "chest") { tab = "chest"; renderPanel(); }
  updateBanner();
}

function updateBanner() {
  const b = $("#banner");
  if (pick) {
    b.hidden = false;
    b.innerHTML = `<span>${esc(pick.label)}</span><button type="button" id="pick-cancel">Cancel (Esc)</button>`;
    $("#pick-cancel").onclick = () => { pick = null; updateBanner(); };
  } else if (tool === "fill") {
    b.hidden = false;
    b.innerHTML = `<span>${fillStart ? "Now click the opposite corner." : "Click the first corner of the box."} Hold Alt to empty the box instead.</span>`;
  } else b.hidden = true;
}

function renderPalette() {
  const q = $<HTMLInputElement>("#block-search").value.trim().toLowerCase();
  $("#cats").innerHTML = CATEGORIES.map((c) => `<button type="button" data-cat="${c}" class="${c === category && !q ? "on" : ""}">${c}</button>`).join("");
  const list = q ? [...BLOCKS.keys()].filter((n) => n !== "minecraft:bedrock" && !n.includes("wall_torch") && shortName(n).replace(/_/g, " ").includes(q)) : paletteFor(category);
  $("#palette").innerHTML = list.map((n) => `<button type="button" class="blk ${n === block ? "on" : ""}" data-block="${n}" title="${esc(prettyName(n))}" aria-label="${esc(prettyName(n))}"><img src="${stage.atlas.swatch(shortName(n))}" alt=""></button>`).join("") || `<p class="muted pal-empty">No block matches.</p>`;
  $("#selected").innerHTML = `<img src="${stage.atlas.swatch(shortName(block))}" alt=""><div><b>${esc(prettyName(block))}</b><small>${esc(blockHint(block))}</small></div>`;
}

function blockHint(n: string): string {
  const b = BLOCKS.get(n);
  if (!b) return "";
  if (b.interact === "toggle") return "Players can switch it on and off. Use it in a trigger.";
  if (b.interact === "button") return "Players can press it. It stays on for a moment.";
  if (n.endsWith("_pressure_plate")) return "Turns on while someone stands on it.";
  if (b.shape === "door") return "Placed two blocks tall. Opens with a click or with redstone.";
  if (n === "redstone_wire") return "Carries power from levers, buttons and plates.";
  if (n === "redstone_lamp") return "Lights up when it gets power.";
  if (b.category === "Liquids") return "Does not flow in the browser test.";
  return b.category;
}

function renderPanel() {
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const p = $("#panel");
  if (tab === "adventure") p.innerHTML = adventurePanel();
  if (tab === "chest") p.innerHTML = chestPanel();
  if (tab === "mobs") p.innerHTML = mobsPanel();
  if (tab === "rules") p.innerHTML = editing ? ruleEditor() : rulesPanel();
  if (tab === "check") p.innerHTML = checkPanel();
  wirePanel();
}

function adventurePanel(): string {
  const preset = PRESETS.find((x) => x.id === adv.plate.preset);
  return `
  <section><h3>About</h3>
    <label class="field"><span>Name</span><input id="f-name" maxlength="48" value="${esc(adv.meta.name)}"></label>
    <label class="field"><span>Made by</span><input id="f-author" maxlength="40" value="${esc(adv.meta.author)}" placeholder="Your player name"></label>
    <div class="field"><span>Rarity</span><div class="rarity-pick">${(["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"] as Rarity[]).map((r) => `<label style="--c:${RARITY_COLOR[r]}"><input type="radio" name="f-rarity" value="${r}" ${r === adv.meta.rarity ? "checked" : ""}><span>${r.charAt(0) + r.slice(1).toLowerCase()}</span></label>`).join("")}</div></div>
    <label class="field"><span>What should players do?</span><textarea id="f-desc" rows="3" maxlength="300" placeholder="A short hint, like: Beat the skeletons and pull the lever.">${esc(adv.meta.description)}</textarea></label>
  </section>
  <section><h3 class="split"><span>Plate</span><span class="count">${preset ? esc(preset.label) : "Custom"}</span></h3>
    <div class="plate-art">${plateDiagram()}</div>
  </section>
  <section><h3>How adventures work</h3>
    <ol class="steps"><li>Players walk into the crystal on the map and see your plate in AR.</li><li>They mine, fight and solve what you built.</li><li>When they break the adventure chest, they get loot for its rarity.</li></ol>
    <button type="button" id="go-test" class="primary wide">${ICON.play}Try your adventure</button>
  </section>
  ${texturePanel()}`;
}

const PP_CREDIT = `<a href="https://www.planetminecraft.com/texture_pack/131pixel-perfection/" target="_blank" rel="noopener">Pixel Perfection</a> by XSSheep and Nova Wostra, by way of <a href="https://codeberg.org/mineclonia/mineclonia" target="_blank" rel="noopener">Mineclonia</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>`;

function texturePanel(): string {
  const src = textureSource;
  if (src) return `<section><h3 class="split"><span>Block textures</span><span class="count">${esc(src.source)}</span></h3>
    <p class="fine">${src.own} of ${src.total} textures come from ${esc(src.source)}. The rest are ${PP_CREDIT}, or drawn by the builder. They are kept in this browser only and never uploaded.</p>
    <button type="button" id="tx-reset" class="wide">Back to the free textures</button>
    <p class="fine" id="tx-status" role="status"></p>
  </section>`;
  return `<section><h3 class="split"><span>Block textures</span><span class="count">Pixel Perfection</span></h3>
    <label class="check"><input type="checkbox" id="tx-own"><span>I own Minecraft: Java Edition and accept the <a href="https://www.minecraft.net/en-us/eula" target="_blank" rel="noopener">Minecraft EULA</a>.</span></label>
    <button type="button" id="tx-mojang" class="wide" disabled>Use Minecraft's own textures</button>
    <p class="fine">Downloads the newest Minecraft (about 40 MB) from Mojang's servers into this browser and keeps only the block textures. Nothing is uploaded or shared.</p>
    <input type="file" id="tx-pick" accept=".zip,.jar" hidden>
    <button type="button" id="tx-file" class="wide">Load a resource pack</button>
    <p class="fine">A Java resource pack (.zip) for Minecraft 1.13 or newer, or a Minecraft .jar from your own computer. Textures larger than 64 pixels are scaled down.</p>
    <p class="fine" id="tx-status" role="status"></p>
    <p class="fine">Block textures now: ${PP_CREDIT}.</p>
  </section>`;
}

async function useTextures(get: () => Promise<{ buf: ArrayBuffer; source: string }>) {
  const status = (t: string) => { const el = document.querySelector("#tx-status"); if (el) el.textContent = t; };
  for (const b of document.querySelectorAll<HTMLButtonElement>("#tx-mojang, #tx-file")) b.disabled = true;
  try {
    const { buf, source } = await get();
    status("Reading the block textures…");
    const built = await buildPack(buf, source);
    await savePack(built);
    try { localStorage.setItem("adventure-builder:draft", snapshot()); } catch { }
    status(`Using ${built.meta.own} textures from ${source}. Reloading…`);
    location.reload();
  } catch (e) {
    status(`That did not work: ${(e as Error).message}`);
    for (const b of document.querySelectorAll<HTMLButtonElement>("#tx-file")) b.disabled = false;
    const own = document.querySelector<HTMLInputElement>("#tx-own");
    const mojang = document.querySelector<HTMLButtonElement>("#tx-mojang");
    if (own && mojang) mojang.disabled = !own.checked;
  }
}

function plateDiagram(): string {
  const [W] = adv.plate.ring, [H] = adv.plate.opening, depth = adv.plate.depth, height = adv.plate.height;
  const u = 104 / 18, rw = W * u, hw = H * u, bw = (H + 2) * u, c = 60;
  const top = `<svg viewBox="0 0 120 120" class="pd-top" aria-label="Plate seen from above">
    <rect x="${c - rw / 2}" y="${c - rw / 2}" width="${rw}" height="${rw}" rx="3" class="pd-deck"/>
    <rect x="${c - bw / 2}" y="${c - bw / 2}" width="${bw}" height="${bw}" class="pd-blend"/>
    <rect x="${c - hw / 2}" y="${c - hw / 2}" width="${hw}" height="${hw}" class="pd-hole"/>
    <text x="${c}" y="${c - rw / 2 - 5}" class="pd-label" text-anchor="middle">${W}×${W}</text>
    <text x="${c}" y="${c + 3}" class="pd-label pd-on-ink" text-anchor="middle">${H}×${H}</text>
  </svg>`;
  const total = depth + height, scale = 96 / total, gy = 12 + height * scale;
  const side = `<svg viewBox="0 0 120 120" class="pd-side" aria-label="Plate seen from the side">
    <rect x="22" y="12" width="76" height="${height * scale}" class="pd-air"/>
    <rect x="22" y="${gy}" width="76" height="${(depth - 1) * scale}" class="pd-ground"/>
    <rect x="22" y="${gy + (depth - 1) * scale}" width="76" height="${scale}" class="pd-bedrock"/>
    <rect x="${60 - hw / 2 * 0.73}" y="${gy - 1}" width="${hw * 0.73}" height="3" class="pd-hole"/>
    <line x1="14" x2="106" y1="${gy}" y2="${gy}" class="pd-line"/>
    <text x="104" y="${12 + height * scale / 2 + 3}" class="pd-label" text-anchor="end">+${height}</text>
    <text x="104" y="${gy + depth * scale / 2 + 3}" class="pd-label" text-anchor="end">−${depth}</text>
  </svg>`;
  return `${top}${side}<p class="pd-cap"><span>From above: the ink square is the hole players dig through. Trees and roofs may hang out over the deck.</span><span>From the side: ${height} layers up, ${depth} down to bedrock.</span></p>`;
}

function chestPanel(): string {
  const c = adv.chest;
  const shown = adv.rules.some((r) => r.then.some((a) => "chest" in a));
  const rname = adv.meta.rarity.charAt(0) + adv.meta.rarity.slice(1).toLowerCase();
  return `
  <section class="chest-hero ${c ? "" : "none"}" style="--c:${RARITY_COLOR[adv.meta.rarity]}">
    <div class="chest-art">${chestArt(RARITY_COLOR[adv.meta.rarity])}</div>
    <div class="chest-meta">
      <b>${rname} chest</b>
      <span>${c ? `At <span class="mono">${c.pos.join(" ")}</span>` : "Not placed yet"}</span>
      <div class="row"><button type="button" id="place-chest" class="${tool === "chest" || !c ? "primary" : ""}">${c ? "Move" : "Place the chest"}</button>${c ? `<button type="button" id="remove-chest" class="quiet">Remove</button>` : ""}</div>
    </div>
  </section>
  ${c ? `<section><h3>When can it be found?</h3>
    <div class="choice2">
      <label class="radio card"><input type="radio" name="vis" value="start" ${shown ? "" : "checked"}><span>${GLYPH.eye}<b>From the start</b><small>Players dig or search until they find it.</small></span></label>
      <label class="radio card"><input type="radio" name="vis" value="rule" ${shown ? "checked" : ""}><span>${GLYPH.lock}<b>After a trigger</b><small>A block hides its place until then.</small></span></label>
    </div>
    ${shown ? `<label class="field"><span>Block that hides it</span><select id="cover">${["minecraft:stone", "minecraft:dirt", "minecraft:stone_bricks", "minecraft:cobblestone", "minecraft:grass_block", "minecraft:sand", "minecraft:gravel", "minecraft:oak_planks", block].filter((v, i, a) => a.indexOf(v) === i).map((s) => `<option value="${s}" ${c.cover === s ? "selected" : ""}>${esc(prettyName(s))}</option>`).join("")}</select></label>
    <p class="muted">Set up what reveals it under <a href="#" id="to-rules">Triggers</a>.</p>` : ""}
  </section>` : `<p class="empty">Every adventure needs one chest. Place it where players should end up.</p>`}`;
}

function mobsPanel(): string {
  const tile = (m: (typeof MOBS)[number]) => `<button type="button" class="mobt ${m.id === mob ? "on" : ""}" data-mob="${m.id}" title="${esc(prettyName(m.id))}">${mobFace(m.id, m.color, m.hostile, 34)}<span>${esc(prettyName(m.id))}</span></button>`;
  const chips = adv.mobs.map((m, i) => {
    const info = MOBS.find((x) => x.id === m.id)!;
    return `<span class="mchip ${info.hostile ? "hostile" : ""}" title="${esc(prettyName(m.id))} at ${m.pos.map((v) => v.toFixed(1)).join(" ")}">${mobFace(m.id, info.color, info.hostile, 18)}<span>${esc(prettyName(m.id))}</span><button type="button" class="x" data-del-mob="${i}" aria-label="Remove ${esc(prettyName(m.id))}">${ICON.close}</button></span>`;
  }).join("");
  const hostileCount = adv.mobs.filter((m) => MOBS.find((x) => x.id === m.id)?.hostile).length;
  return `
  <section><h3>Monsters</h3><div class="mobgrid">${MOBS.filter((m) => m.hostile).map(tile).join("")}</div></section>
  <section><h3>Animals and others</h3><div class="mobgrid">${MOBS.filter((m) => !m.hostile).map(tile).join("")}</div></section>
  <section><h3 class="split"><span>On the plate</span><span class="count">${hostileCount} hostile · ${adv.mobs.length}/64</span></h3>
    ${chips ? `<div class="mchips">${chips}</div>` : `<p class="empty">Pick a creature above, then click the ground to place it.</p>`}</section>`;
}

function rulesPanel(): string {
  const cards = adv.rules.map((r, i) => `
    <article class="rule">
      <span class="key" aria-label="Trigger ${i + 1}">${i + 1}</span>
      <div class="rule-body">
        <header><b>${esc(r.id)}</b><span><button type="button" class="quiet small" data-edit-rule="${i}">Edit</button><button type="button" class="x" data-del-rule="${i}" aria-label="Delete">${ICON.close}</button></span></header>
        <div class="flow"><div class="chips"><span class="k">When</span>${whenChips(r)}</div><div class="chips"><span class="k">Then</span>${thenChips(r)}</div></div>
      </div>
    </article>`).join("");
  const recipe = (id: string, a: string, b: string, title: string, sub: string) => `<button type="button" class="recipe" data-recipe="${id}"><span class="pair">${a}${GLYPH.arrow}${b}</span><b>${title}</b><em>${sub}</em></button>`;
  return `
  <section><h3>Triggers</h3>
    ${cards || `<p class="empty">No triggers yet, so the chest is there from the start. Pick a quick start below.</p>`}
  </section>
  <section><h3>Quick start</h3>
    <div class="recipes">
      ${recipe("mobs", GLYPH.skull, GLYPH.chest, "Beat all monsters", "shows the chest")}
      ${recipe("lever", GLYPH.lever, GLYPH.chest, "Pull a lever", "shows the chest")}
      ${recipe("mine", GLYPH.pickaxe, GLYPH.chest, "Mine a block", "shows the chest")}
      ${recipe("place", GLYPH.place, GLYPH.chest, "Put a block in place", "shows the chest")}
      ${recipe("plate", GLYPH.plate, GLYPH.skull, "Step on a plate", "spawns monsters")}
    </div>
    <button type="button" id="new-rule" class="wide">${ICON.plus}Make your own trigger</button>
  </section>`;
}

function chip(icon: string, text: string, kind = ""): string {
  return `<span class="tchip ${kind}">${icon}<span>${esc(text)}</span></span>`;
}

function swatchIcon(state: string): string {
  return `<img class="tsw" src="${stage.atlas.swatch(shortName(state))}" alt="">`;
}

function whenChips(r: Rule): string {
  const out: string[] = [];
  const b = r.when.blocks;
  if (b) {
    if (b.min !== undefined && b.min < b.cells.length) out.push(chip("", `any ${b.min} of ${b.cells.length}`, "quiet"));
    for (const c of b.cells.slice(0, 3)) {
      const want = String(Array.isArray(c.is ?? c.not) ? (c.is ?? c.not)![0] : c.is ?? c.not);
      const here = world.get(c.pos[0], c.pos[1], c.pos[2]);
      if (c.is === AIR) out.push(chip(GLYPH.pickaxe, `Mine ${here === AIR ? "block" : prettyName(here).toLowerCase()}`));
      else if (c.not === AIR) out.push(chip(GLYPH.place, "Put a block"));
      else if (want.includes("powered=true")) {
        const n = shortName(want);
        if (n === "detector_rail") out.push(chip(GLYPH.plate, "Cart arrives"));
        else out.push(n.endsWith("_pressure_plate") ? chip(GLYPH.plate, "Step on plate") : chip(GLYPH.lever, n.endsWith("_button") ? "Press button" : "Pull lever"));
      } else if (want.includes("lit=true")) out.push(chip(GLYPH.eye, "Lamp lights up"));
      else if (want.includes("open=true")) out.push(chip(GLYPH.eye, "Open door"));
      else out.push(chip(swatchIcon(want), `${c.not ? "Not " : ""}${prettyName(want)}`));
    }
    if (b.cells.length > 3) out.push(chip("", `+${b.cells.length - 3} more`, "quiet"));
  }
  if (r.when.mobsCleared === true) out.push(chip(GLYPH.skull, "Defeat all monsters"));
  else if (r.when.mobsCleared) out.push(chip(GLYPH.area, "Defeat monsters in area"));
  return out.join("") || chip("", "Nothing yet", "quiet");
}

function thenChips(r: Rule): string {
  return r.then.map((a) => {
    if ("chest" in a) return chip(GLYPH.chest, "Chest appears", "ink");
    if ("setBlocks" in a) {
      const blk = a.setBlocks.cells[0]?.block ?? AIR;
      return blk === AIR ? chip(GLYPH.remove, "Remove block") : chip(swatchIcon(blk), `Place ${prettyName(blk).toLowerCase()}`);
    }
    if ("sound" in a) return chip(GLYPH.sound, `Sound: ${(SOUNDS.find((s) => s.id === a.sound.sound)?.label ?? shortName(a.sound.sound)).toLowerCase()}`);
    const info = MOBS.find((m) => m.id === a.summon.entity);
    return chip(info ? mobFace(info.id, info.color, info.hostile, 16) : "", `Spawn ${prettyName(a.summon.entity).toLowerCase()}`);
  }).join("") || chip("", "Nothing yet", "quiet");
}

function ruleEditor(): string {
  const r = editing!;
  const b = r.when.blocks;
  const cells = (b?.cells ?? []).map((c, i) => `<li>${whenChips({ id: "", when: { blocks: { cells: [c] } }, then: [] })}<span class="mono muted">${c.pos.join(" ")}</span><button type="button" class="x" data-del-cell="${i}" aria-label="Remove">${ICON.close}</button></li>`).join("");
  const mc = r.when.mobsCleared;
  const acts = r.then.map((a, i) => `<li>${thenChips({ id: "", when: {}, then: [a] })}<button type="button" class="x" data-del-act="${i}" aria-label="Remove">${ICON.close}</button></li>`).join("");
  const n = b?.cells.length ?? 0;
  return `
  <section><h3 class="keyed"><span class="key">${editingIndex < 0 ? adv.rules.length + 1 : editingIndex + 1}</span>${editingIndex < 0 ? "New trigger" : "Edit trigger"}</h3>
    <label class="field"><span>Name</span><input id="r-id" value="${esc(r.id)}" maxlength="32"></label>
  </section>
  <section><h3>When</h3>
    ${n ? `<ul class="list">${cells}</ul>` : ""}
    ${n > 1 ? `<label class="field"><span>How many must hold</span><select id="r-min">${Array.from({ length: n }, (_, i) => n - i).map((v) => `<option value="${v}" ${(b!.min ?? n) === v ? "selected" : ""}>${v === n ? `all ${n}` : v}</option>`).join("")}</select></label>` : ""}
    ${n ? `<label class="check"><input type="checkbox" id="r-latch" ${b!.latch ? "checked" : ""}><span>Once is enough (a button press counts even after it pops back)</span></label>` : ""}
    ${mc ? `<p class="cond">${mc === true ? "All hostile mobs are defeated" : "The hostile mobs in the red box are defeated"} <button type="button" class="x" id="del-mc" aria-label="Remove">${ICON.close}</button></p>` : ""}
    <div class="adds">
      <button type="button" id="add-cell">+ A block check</button>
      ${mc ? "" : `<button type="button" id="add-mc">+ All monsters defeated</button><button type="button" id="add-area">+ Monsters in an area defeated</button>`}
    </div>
    ${n && mc ? `<p class="muted">Both must hold.</p>` : ""}
  </section>
  <section><h3>Then</h3>
    ${acts ? `<ul class="list">${acts}</ul>` : ""}
    <div class="adds">
      ${adv.chest && !r.then.some((a) => "chest" in a) ? `<button type="button" id="act-chest">+ Show the chest</button>` : ""}
      <button type="button" id="act-set">+ Change a block</button>
      <button type="button" id="act-air">+ Remove a block</button>
      <button type="button" id="act-mob">+ Spawn ${esc(prettyName(mob))}</button>
    </div>
    <div class="adds sound-add">
      <select id="act-sound-name" aria-label="Sound">${SOUNDS.map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join("")}</select>
      <button type="button" id="act-sound">+ Play a sound</button>
    </div>
    <p class="muted">"Change a block" uses the block selected on the left. "Spawn" uses the mob selected under Mobs.</p>
  </section>
  <div class="row">
    <button type="button" id="r-save" class="primary">Save trigger</button>
    <button type="button" id="r-cancel">Cancel</button>
  </div>`;
}

const SUBMIT_URL = ((import.meta.env.VITE_SUBMIT_URL as string | undefined) ?? "").trim();
let sendState: { kind: "idle" | "sending" | "ok" | "error"; text: string } = { kind: "idle", text: "" };

async function sendToEarthforge() {
  const issues = validate(adv, world).filter((i) => i.level === "error");
  if (issues.length) { toast(issues[0].text); return; }
  if (!adv.meta.license) { toast("Tick the sharing box first"); return; }
  sendState = { kind: "sending", text: "" };
  renderPanel();
  try {
    const res = await fetch(SUBMIT_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: snapshot() });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (res.ok) sendState = { kind: "ok", text: `Sent. The team will look at it. Your reference is ${data.id ?? "unknown"}.` };
    else if (res.status === 429) sendState = { kind: "error", text: "You have sent a few already. Try again in a while, or save the file and share it in Discord." };
    else sendState = { kind: "error", text: data.error ? `The server said: ${data.error}` : `The server answered ${res.status}. Save the file and send it in Discord instead.` };
  } catch {
    sendState = { kind: "error", text: "Could not reach Earthforge. Check your connection and try again, or save the file and send it in Discord." };
  }
  if (tab === "check") renderPanel();
}

function checkPanel(): string {
  const issues = validate(adv, world);
  const errors = issues.filter((i) => i.level === "error");
  const list = issues.map((i) => `<li class="${i.level}">${i.level === "error" ? GLYPH.alert : GLYPH.eye}<span>${esc(i.text)}</span></li>`).join("");
  const ready = !errors.length;
  return `
  <section class="status ${ready ? "ready" : "fix"}">
    <span class="status-ic">${ready ? GLYPH.check : GLYPH.alert}</span>
    <div><b>${ready ? "Ready to send" : `${errors.length} thing${errors.length === 1 ? "" : "s"} to fix`}</b><span>${ready ? (issues.length ? "A few notes below, nothing blocking." : "Everything checks out.") : "Fix these before you send it."}</span></div>
  </section>
  ${issues.length ? `<ul class="issues">${list}</ul>` : ""}
  <section><h3>Send it in three steps</h3>
    <ol class="steps sendsteps">
      <li><div><b>Play it once</b><span class="muted">Levers, buttons, plates, lamps and doors work here. The final test happens on our server.</span><button type="button" id="go-test2" class="primary">${ICON.play}Test it</button></div></li>
      <li><div><b>Share it</b><label class="check"><input type="checkbox" id="consent" ${adv.meta.license ? "checked" : ""}><span>I built this myself and share it under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, so Earthforge and others may use and change it with credit.</span></label></div></li>
      <li><div><b>${SUBMIT_URL ? "Send it" : "Save and send"}</b><span class="muted">${SUBMIT_URL ? "Send it straight to the Earthforge team, or save the file and keep it." : "Send the file in our Discord. Upload from here is coming."}</span>
        <div class="row">${SUBMIT_URL ? `<button type="button" id="send" class="primary" ${errors.length || !adv.meta.license || sendState.kind === "sending" ? "disabled" : ""}>${ICON.save}${sendState.kind === "sending" ? "Sending..." : "Send to Earthforge"}</button>` : ""}<button type="button" id="export2" ${errors.length || !adv.meta.license ? "disabled" : ""}>${ICON.save}Save adventure file</button></div>
        ${sendState.kind !== "idle" && sendState.kind !== "sending" ? `<p class="send-state ${sendState.kind}" role="status">${esc(sendState.text)}</p>` : ""}</div></li>
    </ol>
  </section>
  <details><summary>What the server gets</summary><pre class="code">${esc(JSON.stringify(toDefinition(adv, "&lt;template id&gt;", 0), null, 2))}</pre><p class="muted">Heights are shown from the ground (0). Our tool adds the plate's real height.</p></details>`;
}

function wirePanel() {
  const p = $("#panel");
  const on = (sel: string, ev: string, fn: (e: Event) => void) => p.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn));
  on("#f-name", "change", (e) => { adv.meta.name = (e.target as HTMLInputElement).value.trim(); renderTitle(); commit(); });
  on("#f-author", "change", (e) => { adv.meta.author = (e.target as HTMLInputElement).value.trim(); commit(); });
  on("#f-desc", "change", (e) => { adv.meta.description = (e.target as HTMLTextAreaElement).value.trim(); commit(); });
  on("input[name=f-rarity]", "change", (e) => { adv.meta.rarity = (e.target as HTMLInputElement).value as Rarity; renderTitle(); commit(); renderPanel(); });
  on("#go-test, #go-test2", "click", () => startTest());
  on("#tx-own", "change", (e) => { $<HTMLButtonElement>("#tx-mojang").disabled = !(e.target as HTMLInputElement).checked; });
  on("#tx-mojang", "click", () => useTextures(async () => {
    const { buf, version } = await fetchMinecraft((t) => { const el = document.querySelector("#tx-status"); if (el) el.textContent = t; });
    return { buf, source: `Minecraft ${version}` };
  }));
  on("#tx-file", "click", () => $<HTMLInputElement>("#tx-pick").click());
  on("#tx-pick", "change", (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) useTextures(async () => ({ buf: await f.arrayBuffer(), source: /\.jar$/i.test(f.name) ? `Minecraft ${f.name.replace(/\.jar$/i, "")}` : f.name.replace(/\.zip$/i, "") }));
  });
  on("#tx-reset", "click", async () => {
    await savePack(null);
    try { localStorage.setItem("adventure-builder:draft", snapshot()); } catch { }
    location.reload();
  });
  on("#export2", "click", () => exportFile(true));
  on("#send", "click", () => sendToEarthforge());
  on("#consent", "change", (e) => { if ((e.target as HTMLInputElement).checked) adv.meta.license = "CC-BY-SA-4.0"; else delete adv.meta.license; commit(); renderPanel(); });
  on("#place-chest", "click", () => setTool("chest"));
  on("#remove-chest", "click", () => { adv.chest = null; adv.rules.forEach((r) => (r.then = r.then.filter((a) => !("chest" in a)))); commit(); renderPanel(); });
  on("input[name=vis]", "change", (e) => {
    const v = (e.target as HTMLInputElement).value;
    if (v === "start") adv.rules.forEach((r) => (r.then = r.then.filter((a) => !("chest" in a))));
    else if (adv.chest) {
      adv.chest.cover = adv.chest.cover || "minecraft:stone";
      if (!adv.rules.some((r) => r.then.some((a) => "chest" in a))) { tab = "rules"; renderPanel(); toast("Choose what makes the chest appear"); commit(); return; }
    }
    commit();
    renderPanel();
  });
  on("#cover", "change", (e) => { if (adv.chest) adv.chest.cover = (e.target as HTMLSelectElement).value; commit(); });
  on("#to-rules", "click", (e) => { e.preventDefault(); tab = "rules"; renderPanel(); });
  on("[data-mob]", "click", (e) => { mob = (e.currentTarget as HTMLElement).dataset.mob!; setTool("mob"); renderPanel(); });
  on("[data-del-mob]", "click", (e) => { adv.mobs.splice(Number((e.currentTarget as HTMLElement).dataset.delMob), 1); commit(); renderPanel(); });
  on("[data-edit-rule]", "click", (e) => { editingIndex = Number((e.currentTarget as HTMLElement).dataset.editRule); editing = structuredClone(adv.rules[editingIndex]); renderPanel(); drawMarkers(); });
  on("[data-del-rule]", "click", (e) => { adv.rules.splice(Number((e.currentTarget as HTMLElement).dataset.delRule), 1); commit(); renderPanel(); });
  on("#new-rule", "click", () => startRule(newRuleId("trigger")));
  on("[data-recipe]", "click", (e) => recipe((e.currentTarget as HTMLElement).dataset.recipe!));
  on("#r-id", "change", (e) => { editing!.id = (e.target as HTMLInputElement).value.trim().replace(/\s+/g, "-") || editing!.id; });
  on("#r-min", "change", (e) => { editing!.when.blocks!.min = Number((e.target as HTMLSelectElement).value); if (editing!.when.blocks!.min === editing!.when.blocks!.cells.length) delete editing!.when.blocks!.min; });
  on("#r-latch", "change", (e) => { if ((e.target as HTMLInputElement).checked) editing!.when.blocks!.latch = true; else delete editing!.when.blocks!.latch; });
  on("[data-del-cell]", "click", (e) => { const b = editing!.when.blocks!; b.cells.splice(Number((e.currentTarget as HTMLElement).dataset.delCell), 1); if (!b.cells.length) delete editing!.when.blocks; else if (b.min && b.min > b.cells.length) delete b.min; renderPanel(); drawMarkers(); });
  on("#del-mc", "click", () => { delete editing!.when.mobsCleared; renderPanel(); drawMarkers(); });
  on("[data-del-act]", "click", (e) => { editing!.then.splice(Number((e.currentTarget as HTMLElement).dataset.delAct), 1); renderPanel(); drawMarkers(); });
  on("#add-cell", "click", () => pickCellCheck());
  on("#add-mc", "click", () => { editing!.when.mobsCleared = true; renderPanel(); });
  on("#add-area", "click", () => pickArea());
  on("#act-chest", "click", () => { editing!.then.push({ chest: {} }); ensureCover(); renderPanel(); });
  on("#act-set", "click", () => pickAction(block));
  on("#act-air", "click", () => pickAction(AIR));
  on("#act-mob", "click", () => pickSpawn());
  on("#act-sound", "click", () => pickSound($<HTMLSelectElement>("#act-sound-name").value));
  on("#r-save", "click", () => saveRule());
  on("#r-cancel", "click", () => { editing = null; pick = null; updateBanner(); renderPanel(); drawMarkers(); });
}

function ensureCover() {
  if (adv.chest && !adv.chest.cover) adv.chest.cover = "minecraft:stone";
}

function newRuleId(base: string): string {
  let id = base, i = 2;
  while (adv.rules.some((r) => r.id === id)) id = `${base}-${i++}`;
  return id;
}

function startRule(id: string, when: Rule["when"] = {}, then: Action[] = []) {
  editing = { id, when, then };
  editingIndex = -1;
  tab = "rules";
  renderPanel();
  drawMarkers();
}

function saveRule() {
  const r = editing!;
  if (!r.when.blocks && !r.when.mobsCleared) { toast("Add a condition under When"); return; }
  if (!r.then.length) { toast("Add something under Then"); return; }
  if (adv.rules.some((x, i) => x.id === r.id && i !== editingIndex)) { toast("Another trigger has that name"); return; }
  if (editingIndex < 0) adv.rules.push(r); else adv.rules[editingIndex] = r;
  if (r.then.some((a) => "chest" in a)) ensureCover();
  editing = null;
  commit();
  renderPanel();
  toast("Trigger saved");
}

function setPick(p: Pick | null) {
  pick = p;
  updateBanner();
}

function cellOptions(cell: Vec3): { label: string; test: CellTest }[] {
  const s = world.get(cell[0], cell[1], cell[2]);
  const st = parseState(s);
  const b = info(s);
  const opts: { label: string; test: CellTest }[] = [];
  if (s !== AIR && s !== DECK) {
    if (b?.interact === "toggle" || b?.interact === "button" || st.name.endsWith("_pressure_plate")) {
      opts.push({ label: `${prettyName(s)} is switched on`, test: { pos: cell, is: formatState(st.name, { powered: "true" }) } });
      opts.push({ label: `${prettyName(s)} is switched off`, test: { pos: cell, is: formatState(st.name, { powered: "false" }) } });
    }
    if (st.name === "minecraft:redstone_lamp") opts.push({ label: "The lamp is lit", test: { pos: cell, is: "minecraft:redstone_lamp[lit=true]" } });
    if (b?.shape === "door" || b?.shape === "trapdoor" || b?.shape === "gate") opts.push({ label: `${prettyName(s)} is open`, test: { pos: cell, is: formatState(st.name, { open: "true" }) } });
    opts.push({ label: `${prettyName(s)} is mined away`, test: { pos: cell, is: AIR } });
    opts.push({ label: `${prettyName(s)} is still there`, test: { pos: cell, is: st.name } });
  } else {
    opts.push({ label: `${prettyName(block)} is put here`, test: { pos: cell, is: block } });
    opts.push({ label: "Something is put here", test: { pos: cell, not: AIR } });
  }
  if (s !== AIR && block !== st.name) opts.push({ label: `It is replaced by ${prettyName(block)}`, test: { pos: cell, is: block } });
  return opts;
}

function chooseOption(cell: Vec3, done: (t: CellTest) => void) {
  const opts = cellOptions(cell);
  const p = $("#panel");
  const box = document.createElement("div");
  box.className = "chooser";
  box.innerHTML = `<h3>Block at <span class="mono">${cell.join(" ")}</span></h3><p class="muted">What has to be true?</p>${opts.map((o, i) => `<button type="button" data-opt="${i}">${esc(o.label)}</button>`).join("")}<button type="button" class="ghost" data-opt="-1">Cancel</button>`;
  p.prepend(box);
  box.querySelectorAll<HTMLButtonElement>("[data-opt]").forEach((btn) => btn.addEventListener("click", () => {
    const i = Number(btn.dataset.opt);
    box.remove();
    if (i >= 0) done(opts[i].test);
  }));
}

function pickCellCheck(after?: () => void) {
  setPick({
    label: "Click the block the trigger should watch. To watch an empty spot, click the block next to it with Shift.",
    kind: "block",
    done: (cell) => {
      setPick(null);
      chooseOption(cell, (t) => {
        const b = (editing!.when.blocks ??= { cells: [] });
        b.cells.push(t);
        if (t.is && /powered=true/.test(String(t.is)) && /_button/.test(String(t.is))) b.latch = true;
        renderPanel();
        drawMarkers();
        after?.();
      });
    },
  });
}

function pickArea() {
  setPick({
    label: "Click one corner of the area.",
    kind: "space",
    done: (a) => setPick({
      label: "Now click the opposite corner.",
      kind: "space",
      done: (b) => { setPick(null); editing!.when.mobsCleared = { within: [a, b] }; renderPanel(); drawMarkers(); },
    }),
  });
}

function pickAction(state: string) {
  setPick({
    label: state === AIR ? "Click the block that should disappear." : `Click where ${prettyName(state)} should appear. Shift-click to replace the block you click.`,
    kind: state === AIR ? "block" : "space",
    done: (cell) => {
      setPick(null);
      editing!.then.push({ setBlocks: { cells: [{ pos: cell, block: state === AIR ? AIR : placementState(state) }] } });
      renderPanel();
      drawMarkers();
    },
  });
}

function placementState(name: string): string {
  return formatState(name, parseState(name).props) === name ? (BLOCKS.get(name) ? formatState(name, BLOCKS.get(name)!.defaults) : name) : name;
}

function pickSpawn() {
  setPick({
    label: `Click where ${prettyName(mob)} should appear.`,
    kind: "space",
    done: (cell) => { setPick(null); editing!.then.push({ summon: { entity: mob, pos: [cell[0] + 0.5, cell[1], cell[2] + 0.5] } }); renderPanel(); drawMarkers(); },
  });
}

function pickSound(id: string) {
  setPick({
    label: "Click where the sound should come from.",
    kind: "space",
    done: (cell) => { setPick(null); editing!.then.push({ sound: { sound: id, pos: [cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5] } }); renderPanel(); drawMarkers(); },
  });
}

function recipe(kind: string) {
  if (kind !== "plate" && !adv.chest) { toast("Place the chest first"); tab = "chest"; setTool("chest"); renderPanel(); return; }
  if (kind === "mobs") {
    startRule(newRuleId("chest"), { mobsCleared: true }, [{ chest: {} }]);
    ensureCover();
    saveRule();
    if (!adv.mobs.some((m) => MOBS.find((x) => x.id === m.id)?.hostile)) toast("Now place some monsters under Mobs");
    return;
  }
  if (kind === "lever" || kind === "mine" || kind === "place") {
    startRule(newRuleId("chest"), {}, [{ chest: {} }]);
    const label = kind === "lever" ? "Click the lever (place one first if you have none)." : kind === "mine" ? "Click the block that has to be mined." : "Click the spot where the right block must go.";
    setPick({
      label,
      kind: kind === "place" ? "space" : "block",
      done: (cell) => {
        setPick(null);
        const s = world.get(cell[0], cell[1], cell[2]);
        const b = info(s);
        let test: CellTest;
        if (kind === "lever") {
          if (!b?.interact || b.interact === "open") { toast("That is not a lever or a button"); renderPanel(); return; }
          test = { pos: cell, is: formatState(parseState(s).name, { powered: "true" }) };
        } else if (kind === "mine") test = { pos: cell, is: AIR };
        else test = { pos: cell, is: block };
        editing!.when.blocks = { cells: [test], ...(b?.interact === "button" ? { latch: true } : {}) };
        renderPanel();
        drawMarkers();
        if (kind === "place") toast(`Players must put ${prettyName(block)} there. Pick another block on the left first to change it.`);
      },
    });
    return;
  }
  if (kind === "plate") {
    startRule(newRuleId("ambush"), {}, []);
    setPick({
      label: "Click the pressure plate (place one first).",
      kind: "block",
      done: (cell) => {
        const s = world.get(cell[0], cell[1], cell[2]);
        if (!shortName(s).endsWith("_pressure_plate")) { toast("That is not a pressure plate"); setPick(null); return; }
        editing!.when.blocks = { cells: [{ pos: cell, is: formatState(parseState(s).name, { powered: "true" }) }], latch: true };
        renderPanel();
        drawMarkers();
        if (!MOBS.find((m) => m.id === mob)?.hostile) mob = "minecraft:zombie";
        pickSpawn();
      },
    });
  }
}

function pointerRay(e: PointerEvent | MouseEvent): THREE.Raycaster {
  const r = stage.renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const rc = new THREE.Raycaster();
  rc.setFromCamera(ndc, stage.camera);
  return rc;
}

function hitAt(e: PointerEvent | MouseEvent) {
  const rc = pointerRay(e);
  const hit = raycast(world, rc.ray.origin, rc.ray.direction, 300, solidForPick(world, cutY));
  return { hit, ray: rc };
}

function hitMob(rc: THREE.Raycaster): number {
  const hits = rc.intersectObjects(stage.mobs.children, true);
  if (!hits.length) return -1;
  let o: THREE.Object3D | null = hits[0].object;
  while (o && !o.userData.mob) o = o.parent;
  return o ? stage.mobs.children.indexOf(o) : -1;
}

function lookFacing(): string {
  const d = new THREE.Vector3();
  stage.camera.getWorldDirection(d);
  return facingFromDir(d.x, d.z);
}

let downAt: { x: number; y: number } | null = null;
const canvas = stage.renderer.domElement;

canvas.addEventListener("pointerdown", (e) => {
  if (e.button === 0) downAt = { x: e.clientX, y: e.clientY };
  if (e.button === 2 && fly.on) { fly.look = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); }
});
canvas.addEventListener("pointermove", (e) => {
  if (!fly.look) return;
  fly.yaw -= (e.clientX - fly.look.x) * 0.004;
  fly.pitch = THREE.MathUtils.clamp(fly.pitch - (e.clientY - fly.look.y) * 0.004, -1.55, 1.55);
  fly.look = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointerup", (e) => { if (e.button === 2) fly.look = null; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("wheel", (e) => {
  if (!fly.on) return;
  e.preventDefault();
  const d = new THREE.Vector3();
  stage.camera.getWorldDirection(d);
  stage.camera.position.addScaledVector(d, -Math.sign(e.deltaY) * 1.5);
}, { passive: false });
canvas.addEventListener("pointerup", (e) => {
  if (e.button !== 0 || !downAt || playing) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6;
  downAt = null;
  if (moved) return;
  click(e);
});
canvas.addEventListener("pointermove", (e) => { if (!playing) hover(e); });
canvas.addEventListener("pointerleave", () => { hoverBox.visible = false; ghost.visible = false; $("#hover").textContent = ""; });

function hover(e: PointerEvent) {
  const { hit } = hitAt(e);
  hoverBox.visible = !!hit;
  ghost.visible = false;
  fillBox.visible = false;
  const info2 = $("#hover");
  if (!hit) { info2.textContent = ""; return; }
  const [x, y, z] = hit.cell;
  hoverBox.position.set(x + 0.5, y + 0.5, z + 0.5);
  const s = world.get(x, y, z);
  info2.innerHTML = `<span class="mono">${x} ${y} ${z}</span> ${s === DECK ? "Deck (hidden ground)" : esc(prettyName(s))}`;
  const target: Vec3 = [x + hit.normal[0], y + hit.normal[1], z + hit.normal[2]];
  const placing = (tool === "build" || tool === "chest" || tool === "mob" || (pick?.kind === "space")) && !(pick?.kind === "block");
  if (placing && !e.shiftKey) {
    ghost.visible = true;
    ghost.position.set(target[0] + 0.5, target[1] + 0.5, target[2] + 0.5);
    (ghost.material as THREE.LineBasicMaterial).color.set(world.editable(target[0], target[1], target[2]) ? "#5ee07a" : "#ff5a5a");
  }
  if (tool === "fill" && fillStart && !pick) {
    const end = e.altKey ? hit.cell : target;
    showFill(fillStart, end);
  }
}

function showFill(a: Vec3, b: Vec3) {
  const lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])], hi = [Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1, Math.max(a[2], b[2]) + 1];
  fillBox.visible = true;
  fillBox.scale.set(hi[0] - lo[0] + 0.02, hi[1] - lo[1] + 0.02, hi[2] - lo[2] + 0.02);
  fillBox.position.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
}

function pickBlock(x: number, y: number, z: number) {
  const s = world.get(x, y, z);
  if (s === DECK || !BLOCKS.has(parseState(s).name)) { toast("That block cannot be copied"); return; }
  block = parseState(s).name.replace("wall_torch", "torch");
  category = BLOCKS.get(block)?.category ?? category;
  $<HTMLInputElement>("#block-search").value = "";
  renderPalette();
  if (tool !== "build" && tool !== "fill") setTool("build");
  toast(`Copied ${prettyName(block)}`);
}

let middleAt: { x: number; y: number } | null = null;
canvas.addEventListener("pointerdown", (e) => { if (e.button === 1) { middleAt = { x: e.clientX, y: e.clientY }; e.preventDefault(); } });
canvas.addEventListener("pointerup", (e) => {
  if (e.button !== 1 || !middleAt || playing) return;
  const moved = Math.hypot(e.clientX - middleAt.x, e.clientY - middleAt.y) > 6;
  middleAt = null;
  if (moved) return;
  const { hit } = hitAt(e);
  if (hit) pickBlock(hit.cell[0], hit.cell[1], hit.cell[2]);
});
canvas.addEventListener("auxclick", (e) => { if (e.button === 1) e.preventDefault(); });

function click(e: PointerEvent) {
  const { hit, ray } = hitAt(e);
  if (pick) {
    if (!hit) return;
    const cell: Vec3 = pick.kind === "space" && !e.shiftKey ? [hit.cell[0] + hit.normal[0], hit.cell[1] + hit.normal[1], hit.cell[2] + hit.normal[2]] : pick.kind === "block" && e.shiftKey ? [hit.cell[0] + hit.normal[0], hit.cell[1] + hit.normal[1], hit.cell[2] + hit.normal[2]] : hit.cell;
    pick.done(cell);
    return;
  }
  if (tool === "mine") {
    const mi = hitMob(ray);
    if (mi >= 0 && (!hit || ray.ray.origin.distanceTo(stage.mobs.children[mi].position) < hit.dist + 1)) {
      adv.mobs.splice(mi, 1);
      commit();
      if (tab === "mobs") renderPanel();
      return;
    }
  }
  if (!hit) return;
  const [x, y, z] = hit.cell;
  const target: Vec3 = [x + hit.normal[0], y + hit.normal[1], z + hit.normal[2]];
  if (tool === "pick") {
    pickBlock(x, y, z);
    return;
  }
  if (tool === "build") {
    const point = ray.ray.at(hit.dist, new THREE.Vector3());
    const upper = point.y - Math.floor(point.y) > 0.5;
    const list = placements(block, target, hit.normal, lookFacing(), upper);
    if (adv.chest && list.some(([c]) => c[0] === adv.chest!.pos[0] && c[1] === adv.chest!.pos[1] && c[2] === adv.chest!.pos[2])) { toast("That is the chest's spot"); return; }
    if (!list.every(([c]) => world.editable(c[0], c[1], c[2]))) { toast(target[1] === 0 ? "The deck around the hole stays as it is. Build on top of it instead." : "You cannot build there"); return; }
    if (!list.every(([c]) => world.get(c[0], c[1], c[2]) === AIR || info(world.get(c[0], c[1], c[2]))?.shape === "liquid" || info(world.get(c[0], c[1], c[2]))?.shape === "cross")) return;
    for (const [c, s] of list) world.set(c[0], c[1], c[2], s);
    commit();
    return;
  }
  if (tool === "mine") {
    if (!world.editable(x, y, z)) { toast(y === world.minY ? "Bedrock stays" : "That is the deck. It hides the ground around the hole."); return; }
    const s = world.get(x, y, z);
    world.set(x, y, z, AIR);
    if (info(s)?.shape === "door") {
      const other = s.includes("half=upper") ? y - 1 : y + 1;
      if (info(world.get(x, other, z))?.shape === "door") world.set(x, other, z, AIR);
    }
    commit();
    return;
  }
  if (tool === "fill") {
    const cell = e.altKey ? hit.cell : target;
    if (!fillStart) { fillStart = cell; updateBanner(); return; }
    const a = fillStart, b = cell;
    fillStart = null;
    let n = 0;
    for (let xx = Math.min(a[0], b[0]); xx <= Math.max(a[0], b[0]); xx++)
      for (let yy = Math.min(a[1], b[1]); yy <= Math.max(a[1], b[1]); yy++)
        for (let zz = Math.min(a[2], b[2]); zz <= Math.max(a[2], b[2]); zz++) {
          if (!world.editable(xx, yy, zz)) continue;
          world.set(xx, yy, zz, e.altKey ? AIR : placements(block, [xx, yy, zz], [0, 1, 0], lookFacing(), false)[0][1]);
          n++;
        }
    fillBox.visible = false;
    updateBanner();
    commit();
    toast(`${e.altKey ? "Emptied" : "Filled"} ${n} blocks`);
    return;
  }
  if (tool === "chest") {
    if (!world.editable(target[0], target[1], target[2]) || world.get(target[0], target[1], target[2]) !== AIR) { toast("The chest needs an empty spot inside the plate"); return; }
    adv.chest = { pos: target, cover: adv.chest?.cover ?? "" };
    commit();
    setTool("build");
    renderPanel();
    toast("Chest placed");
    return;
  }
  if (tool === "mob") {
    if (!world.editable(target[0], target[1], target[2]) || world.get(target[0], target[1], target[2]) !== AIR) { toast("Mobs need an empty spot on the plate"); return; }
    if (adv.mobs.length >= 64) { toast("At most 64 mobs"); return; }
    adv.mobs.push({ id: mob, pos: [target[0] + 0.5, target[1], target[2] + 0.5], yaw: Math.round(Math.random() * 8) * (Math.PI / 4) });
    commit();
    if (tab === "mobs") renderPanel();
  }
}

function startTest() {
  if (playing) return;
  if (!adv.chest) { toast("Place the chest first"); tab = "chest"; renderPanel(); return; }
  document.body.classList.add("playing");
  controls.enabled = false;
  stage.overlay.clear();
  playing = new Playtest(stage, adv, world, $("#view"), () => {
    playing = null;
    document.body.classList.remove("playing");
    controls.enabled = true;
    frameCamera();
    refresh();
  });
  if (import.meta.env.DEV) (window as unknown as { __play: unknown }).__play = playing;
}

function slug(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "adventure"; }

function exportFile(forSending = false) {
  if (forSending) {
    const issues = validate(adv, world).filter((i) => i.level === "error");
    if (issues.length) { toast(issues[0].text); tab = "check"; renderPanel(); return; }
    if (!adv.meta.license) { toast("Tick the sharing box under Send first"); tab = "check"; renderPanel(); return; }
  }
  const blob = new Blob([snapshot()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug(adv.meta.name)}.adventure.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("Saved");
}

function showStart(canClose: boolean) {
  const s = $("#start");
  s.hidden = false;
  s.innerHTML = `
  <div class="start-card">
    <div class="start-head">${mark(44)}<div><h1>Build an adventure</h1>
    <p class="lead">Make a crystal adventure for Earthforge. Build it, hide the chest, add monsters and triggers, try it, and send it to us.</p></div></div>
    <form id="new-form">
      <label class="field"><span>Name</span><input id="n-name" required maxlength="48" placeholder="The Sunken Crypt"></label>
      <label class="field"><span>Made by</span><input id="n-author" maxlength="40" placeholder="Your player name"></label>
      <fieldset><legend>Size</legend><div class="presets">
        ${PRESETS.map((p, i) => `<label class="preset"><input type="radio" name="preset" value="${p.id}" ${i === 0 ? "checked" : ""}><span>${platePic(p.ring, p.opening)}<b>${esc(p.label)}</b><small>${esc(p.note)}</small></span></label>`).join("")}
      </div></fieldset>
      <div class="two">
        <label class="field"><span>Ground</span><select id="n-ground">${GROUNDS.map((g) => `<option value="${g.id}">${esc(g.label)}</option>`).join("")}</select></label>
        <label class="field"><span>Depth to bedrock</span><select id="n-depth">${[9, 13, 16, 20].map((d) => `<option value="${d}" ${d === 13 ? "selected" : ""}>${d} layers${d === 13 ? " (like most originals)" : ""}</option>`).join("")}</select></label>
        <label class="field"><span>Rarity</span><select id="n-rarity">${["COMMON", "UNCOMMON", "RARE", "EPIC"].map((r) => `<option value="${r}">${r.charAt(0) + r.slice(1).toLowerCase()}</option>`).join("")}</select></label>
      </div>
      <div class="row"><button type="submit" class="primary">Start building</button><button type="button" id="n-example">Small example</button><button type="button" id="n-example-big">Big example</button>${canClose ? `<button type="button" id="n-close" class="ghost">Back</button>` : ""}</div>
      <div class="row legendary-row"><span class="fine">Legendary examples:</span>${LEGENDARY.map((l) => `<button type="button" class="ghost" data-legendary="${l.id}">${esc(l.label)}</button>`).join("")}</div>
    </form>
    <p class="fine">This page ships no Mojang files. Its blocks are drawn by the page itself. Earthforge is not affiliated with Mojang or Microsoft.</p>
  </div>`;
  $<HTMLFormElement>("#new-form").onsubmit = (e) => {
    e.preventDefault();
    const preset = PRESETS.find((p) => p.id === (document.querySelector<HTMLInputElement>("input[name=preset]:checked")?.value ?? "small"))!;
    const ground = GROUNDS.find((g) => g.id === $<HTMLSelectElement>("#n-ground").value)!;
    const { adventure, world: w } = newAdventure($<HTMLInputElement>("#n-name").value.trim(), $<HTMLInputElement>("#n-author").value.trim(), $<HTMLSelectElement>("#n-rarity").value as Rarity, preset, Number($<HTMLSelectElement>("#n-depth").value), ground);
    s.hidden = true;
    tab = "adventure";
    load(adventure, w);
    toast("Dig a hole, build something, and place the chest");
    fullPrompt("start");
  };
  $("#n-example").onclick = () => { const ex = leverCellar(); s.hidden = true; tab = "rules"; load(ex.adventure, ex.world); toast("Press Test it to play the example"); };
  $("#n-example-big").onclick = () => { const ex = emberdeepKeep(); s.hidden = true; tab = "rules"; load(ex.adventure, ex.world); toast("Use the Layer slider to look inside, or press Test it to play"); };
  s.querySelectorAll<HTMLButtonElement>("[data-legendary]").forEach((b) => {
    b.onclick = () => { const l = LEGENDARY.find((x) => x.id === b.dataset.legendary)!.make(); s.hidden = true; tab = "rules"; load(l.adventure, l.world); toast("Use the Layer slider to look inside, or press Test it to play"); };
  });
  if (canClose) $("#n-close").onclick = () => { s.hidden = true; };
}

function platePic(ring: [number, number], opening: [number, number]): string {
  const S = 64, u = S / 18, rw = ring[0] * u, ow = opening[0] * u;
  return `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" aria-hidden="true"><rect x="${(S - rw) / 2}" y="${(S - rw) / 2}" width="${rw}" height="${rw}" rx="2" class="pic-deck"/><rect x="${(S - ow) / 2}" y="${(S - ow) / 2}" width="${ow}" height="${ow}" class="pic-hole"/></svg>`;
}

document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => (b.onclick = () => setTool(b.dataset.tool as Tool)));
document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab as Tab; renderPanel(); }));
$("#cats").addEventListener("click", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>("[data-cat]"); if (c) { category = c.dataset.cat as Category; $<HTMLInputElement>("#block-search").value = ""; renderPalette(); } });
$("#palette").addEventListener("click", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>("[data-block]"); if (c) { block = c.dataset.block!; renderPalette(); if (tool !== "fill") setTool("build"); if (editing) renderPanel(); } });
$("#block-search").addEventListener("input", () => renderPalette());
$("#adv-name").addEventListener("change", (e) => { adv.meta.name = (e.target as HTMLInputElement).value.trim(); commit(); if (tab === "adventure") renderPanel(); });
$("#btn-undo").onclick = doUndo;
$("#btn-redo").onclick = doRedo;
$("#btn-new").onclick = () => showStart(true);
$("#btn-export").onclick = () => exportFile(false);
$("#btn-test").onclick = startTest;
$<HTMLInputElement>("#file-open").onchange = async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  try {
    if (f.size > 4_000_000) throw new Error("the file is too big");
    const a = JSON.parse(await f.text()) as Adventure;
    checkFile(a);
    $("#start").hidden = true;
    load(a);
    toast(`Opened ${a.meta.name}`);
  } catch (err) {
    toast(`Could not open the file: ${(err as Error).message}`);
  }
  (e.target as HTMLInputElement).value = "";
};
$<HTMLInputElement>("#cut").addEventListener("input", (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  cutY = v >= world.maxY ? null : v;
  $("#cut-val").textContent = cutY === null ? "all" : String(cutY);
  refresh();
});
$("#cut-ground").onclick = () => { $<HTMLInputElement>("#cut").value = "-1"; cutY = -1; $("#cut-val").textContent = "-1"; refresh(); };
$("#cut-all").onclick = () => { $<HTMLInputElement>("#cut").value = String(world.maxY); cutY = null; $("#cut-val").textContent = "all"; refresh(); };

document.addEventListener("keydown", (e) => {
  if (playing) return;
  const t = e.target as HTMLElement;
  if (t.matches("input, textarea, select")) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); doRedo(); return; }
  if (rebinding) return;
  const act = actionOf(e.code);
  const ctrlIsFly = bound("down") === "ControlLeft" || bound("slow") === "ControlLeft";
  const modifierHeld = (e.ctrlKey && !ctrlIsFly && act !== "down" && act !== "slow") || e.metaKey;
  if (act && !modifierHeld && (fly.on || ["forward", "back", "left", "right", "up"].includes(act))) {
    e.preventDefault();
    enterFly();
    if (act === "forward" && !e.repeat) {
      const now = performance.now();
      if (now - fly.lastForward < 300) fly.sprint = true;
      fly.lastForward = now;
    }
    fly.keys.add(norm(e.code));
    return;
  }
  if (fly.on && e.ctrlKey && ["s", "d", "a", "f", "e", "q"].includes(e.key.toLowerCase())) e.preventDefault();
  if (e.key === "Escape") { if (pick) { setPick(null); return; } if (fly.on) { leaveFly(); return; } fillStart = null; fillBox.visible = false; updateBanner(); return; }
  const map: Record<string, Tool> = { b: "build", r: "mine", f: "fill", i: "pick", c: "chest", m: "mob" };
  const tl = map[e.key.toLowerCase()];
  if (tl) setTool(tl);
  if (e.key === "PageDown" || e.key === "PageUp") {
    const c = $<HTMLInputElement>("#cut");
    c.value = String(Number(c.value) + (e.key === "PageUp" ? 1 : -1));
    c.dispatchEvent(new Event("input"));
  }
});

document.addEventListener("keyup", (e) => { fly.keys.delete(norm(e.code)); });
window.addEventListener("beforeunload", (e) => {
  if (!fly.on && !fly.keys.size) return;
  e.preventDefault();
  e.returnValue = "";
});

let rebinding: FlyAction | null = null;
function renderKeys() {
  const pop = $("#keys-pop");
  pop.innerHTML = `<h3>Fly keys</h3>
    <div class="keys-grid">${FLY_ACTIONS.map((a) => `<span>${a.label}</span><button type="button" data-bind="${a.id}" class="${rebinding === a.id ? "listening" : ""}">${rebinding === a.id ? "Press a key…" : esc(keyName(bound(a.id)))}</button>`).join("")}</div>
    <label class="field"><span>Speed: ${settings.speed} blocks a second</span><input type="range" id="fly-speed" min="2" max="40" step="1" value="${settings.speed}"></label>
    <p class="muted">Double-tap ${esc(keyName(bound("forward")))} to go faster. Ctrl+W closes the tab in most browsers. Press Full screen at the bottom: then the page locks the keyboard and Ctrl is safe (Chrome and Edge). Your work is saved all the time.</p>
    <div class="row"><button type="button" id="keys-reset">Reset</button><button type="button" id="keys-close" class="primary">Done</button></div>`;
  pop.querySelectorAll<HTMLButtonElement>("[data-bind]").forEach((b) => (b.onclick = () => { rebinding = b.dataset.bind as FlyAction; renderKeys(); }));
  $<HTMLInputElement>("#fly-speed").oninput = (e) => { settings.speed = Number((e.target as HTMLInputElement).value); saveSettings(); pop.querySelector(".field span")!.textContent = `Speed: ${settings.speed} blocks a second`; };
  $("#keys-reset").onclick = () => { settings.keys = { ...DEFAULT_KEYS }; settings.speed = 14; rebinding = null; saveSettings(); renderKeys(); updateHint(); };
  $("#keys-close").onclick = () => { rebinding = null; pop.hidden = true; };
}
document.addEventListener("keydown", (e) => {
  if (!rebinding) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.code !== "Escape") {
    const code = norm(e.code);
    const other = (Object.keys(settings.keys) as FlyAction[]).find((a) => a !== rebinding && settings.keys[a] === code);
    if (other) settings.keys[other] = settings.keys[rebinding];
    settings.keys[rebinding] = e.code === "Backspace" && rebinding === "slow" ? "" : code;
    saveSettings();
    updateHint();
  }
  rebinding = null;
  renderKeys();
}, true);
type KeyboardLock = { lock?: (codes?: string[]) => Promise<void>; unlock?: () => void };
const kbd = (navigator as unknown as { keyboard?: KeyboardLock }).keyboard;
let ctrlTipShown = false;
function fullPrompt(reason: "start" | "fly") {
  if (document.fullscreenElement || playing) return;
  try { if (localStorage.getItem("adventure-builder:no-full-prompt")) return; } catch { }
  const key = `full-prompt-${reason}`;
  if ((window as unknown as Record<string, boolean>)[key]) return;
  (window as unknown as Record<string, boolean>)[key] = true;
  const el = $("#full-prompt");
  el.hidden = false;
  el.innerHTML = `<div class="fp-ic">${ICON.full}</div>
    <div class="fp-text"><b>Build in full screen</b><span>${reason === "fly" ? "You are flying. In full screen Ctrl+W can't close the tab by accident, and you get more room." : "More room for the plate, and Ctrl+W can't close the tab by accident while you fly."}</span></div>
    <div class="fp-actions"><button type="button" class="primary" id="fp-go">${ICON.full}Go full screen</button><button type="button" class="quiet" id="fp-later">Not now</button><button type="button" class="quiet" id="fp-never">Don't ask again</button></div>`;
  $("#fp-go").onclick = () => { el.hidden = true; void goFull(); };
  $("#fp-later").onclick = () => { el.hidden = true; };
  $("#fp-never").onclick = () => { el.hidden = true; try { localStorage.setItem("adventure-builder:no-full-prompt", "1"); } catch { } };
}

async function goFull() {
  try {
    await document.documentElement.requestFullscreen();
    await kbd?.lock?.();
    toast(kbd?.lock ? "Full screen: Ctrl+W can no longer close the tab. Hold Esc to leave." : "Full screen. This browser cannot lock Ctrl+W, so pick another Down key under Keys.");
  } catch {
    toast("Full screen was blocked by the browser");
  }
}

function updateFull() {
  const on = !!document.fullscreenElement;
  $("#full-btn").classList.toggle("on", on);
  $("#full-btn").lastChild!.textContent = on ? "Exit full screen" : "Full screen";
}
$("#full-btn").onclick = async () => {
  if (document.fullscreenElement) { await document.exitFullscreen(); return; }
  await goFull();
};
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) kbd?.unlock?.(); else $("#full-prompt").hidden = true; updateFull(); });
document.addEventListener("keydown", (e) => {
  if (ctrlTipShown || document.fullscreenElement || !e.ctrlKey || !fly.on) return;
  if (bound("down") !== "ControlLeft" && bound("slow") !== "ControlLeft") return;
  ctrlTipShown = true;
  toast("Ctrl+W can close the tab. Press Full screen at the bottom to fly safely with Ctrl.");
});
$("#keys-btn").onclick = () => { const pop = $("#keys-pop"); pop.hidden = !pop.hidden; if (!pop.hidden) renderKeys(); };
window.addEventListener("blur", () => fly.keys.clear());
$("#fly-toggle").onclick = () => { if (fly.on) leaveFly(); else enterFly(); };

function loop() {
  requestAnimationFrame(loop);
  if (playing) return;
  flyStep();
  if (!fly.on) controls.update();
  stage.render();
}

renderPalette();
setTool("build");
updateHint();
const draft = (() => { try { return localStorage.getItem("adventure-builder:draft"); } catch { return null; } })();
if (draft) {
  try {
    const a = JSON.parse(draft) as Adventure;
    load(a);
    setTimeout(() => fullPrompt("start"), 900);
  } catch {
    const ex = leverCellar();
    load(ex.adventure, ex.world);
    showStart(false);
  }
} else {
  const ex = leverCellar();
  load(ex.adventure, ex.world);
  showStart(false);
}
loop();

if (import.meta.env.DEV) Object.assign(window, { __dbg: () => ({ adv, world, stage, cutY, controls }) });

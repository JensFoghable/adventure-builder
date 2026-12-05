import * as THREE from "three";
import pack from "./pack/blocks.json";
import sheetUrl from "./pack/blocks.png";
import { BuiltPack, loadPack } from "./userpack";

const TILE = 16;

type RGB = [number, number, number];

const DYES: Record<string, RGB> = {
  white: [233, 236, 236], orange: [240, 118, 19], magenta: [189, 68, 179], light_blue: [58, 175, 217],
  yellow: [248, 197, 39], lime: [112, 185, 25], pink: [237, 141, 172], gray: [62, 68, 71],
  light_gray: [142, 142, 134], cyan: [21, 137, 145], purple: [121, 42, 172], blue: [53, 57, 157],
  brown: [114, 71, 40], green: [84, 109, 27], red: [160, 39, 34], black: [20, 21, 25],
};

const WOODS: Record<string, RGB> = {
  oak: [162, 130, 78], spruce: [114, 84, 48], birch: [196, 179, 123], jungle: [160, 115, 80],
  dark_oak: [66, 43, 20], acacia: [168, 90, 50],
};

const BARK: Record<string, RGB> = {
  oak: [109, 85, 50], spruce: [58, 37, 16], birch: [216, 215, 210], jungle: [85, 67, 25], dark_oak: [60, 46, 26], acacia: [103, 96, 86],
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(c: RGB, f: number): string {
  return `rgb(${Math.max(0, Math.min(255, c[0] * f)) | 0},${Math.max(0, Math.min(255, c[1] * f)) | 0},${Math.max(0, Math.min(255, c[2] * f)) | 0})`;
}

function woodOf(n: string): string | undefined {
  return ["dark_oak", "oak", "spruce", "birch", "jungle", "acacia"].find((w) => n.startsWith(w + "_") || n.includes("_" + w + "_") || n.startsWith("stripped_" + w));
}

function baseColor(n: string): RGB {
  const dye = Object.keys(DYES).sort((a, b) => b.length - a.length).find((d) => n.startsWith(d + "_"));
  if (dye && /wool|carpet|concrete|terracotta|stained/.test(n)) {
    const c = DYES[dye];
    if (n.includes("terracotta")) return [c[0] * 0.65 + 60, c[1] * 0.55 + 45, c[2] * 0.5 + 40];
    return c;
  }
  if (n.endsWith("_leaves")) return n.startsWith("birch") ? [110, 150, 70] : n.startsWith("spruce") ? [60, 100, 60] : [60, 130, 40];
  const w = woodOf(n);
  if (w) return n.includes("log") && !n.startsWith("stripped") ? BARK[w] : WOODS[w];
  const table: [RegExp, RGB][] = [
    [/^grass_block|short_grass|fern|vine|lily_pad/, [96, 158, 60]], [/leaves/, [60, 130, 40]], [/coarse_dirt|dirt_path/, [125, 92, 62]], [/dirt|farmland/, [134, 96, 67]],
    [/red_sandstone|red_sand/, [186, 99, 29]], [/sandstone|^sand$/, [219, 207, 163]], [/gravel/, [131, 127, 126]], [/bedrock/, [70, 70, 70]],
    [/mossy/, [105, 120, 90]], [/cobble/, [122, 122, 122]], [/granite/, [154, 106, 89]], [/diorite/, [188, 188, 188]], [/andesite/, [136, 136, 136]],
    [/stone_brick|stone_slab|stone_button|^stone/, [125, 125, 125]], [/bricks|brick_/, [150, 85, 70]], [/prismarine/, [70, 140, 120]],
    [/packed_ice/, [141, 180, 250]], [/ice/, [145, 183, 253]], [/snow/, [245, 250, 252]], [/glass/, [200, 230, 240]],
    [/gold/, [246, 208, 61]], [/iron/, [200, 200, 200]], [/lapis/, [38, 67, 138]], [/diamond/, [92, 219, 213]], [/redstone/, [170, 20, 10]], [/coal/, [40, 40, 40]],
    [/bookshelf/, [160, 120, 70]], [/hay/, [200, 170, 40]], [/melon/, [110, 150, 40]], [/pumpkin/, [200, 120, 25]], [/cactus/, [70, 120, 40]],
    [/brown_mushroom/, [150, 110, 80]], [/red_mushroom/, [190, 40, 35]], [/glowstone/, [230, 190, 110]], [/bone_block/, [225, 220, 200]],
    [/note_block/, [110, 70, 50]], [/cauldron|flower_pot|potted/, [80, 80, 85]], [/cobweb/, [230, 230, 230]], [/water/, [50, 90, 220]], [/lava/, [230, 110, 20]],
    [/dandelion|sunflower/, [245, 220, 40]], [/poppy|rose|red_tulip/, [210, 30, 30]], [/azure_bluet|oxeye/, [235, 235, 235]], [/cornflower|blue_orchid/, [70, 110, 220]],
    [/orange_tulip/, [240, 130, 30]], [/lily_of_the_valley/, [240, 240, 240]], [/dead_bush/, [140, 100, 50]], [/sugar_cane/, [140, 190, 90]],
    [/ladder|torch|lever|tripwire/, [150, 115, 70]], [/rail/, [140, 130, 120]], [/repeater/, [160, 160, 160]], [/smooth/, [200, 190, 150]],
  ];
  for (const [re, c] of table) if (re.test(n)) return c;
  return [150, 150, 150];
}

type Painter = (ctx: CanvasRenderingContext2D, n: string, face: string, r: () => number) => void;

function noise(ctx: CanvasRenderingContext2D, c: RGB, r: () => number, amount = 0.14) {
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      ctx.fillStyle = shade(c, 1 - amount + r() * amount * 2);
      ctx.fillRect(x, y, 1, 1);
    }
}

function image(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

interface Sheet { img: HTMLImageElement; tile: number; cols: number; keys: Record<string, number>; user: BuiltPack["meta"] | null }

const SHEET: Sheet | null = typeof Image === "undefined" ? null : await (async () => {
  const user = await loadPack();
  const own = user && (await image(URL.createObjectURL(user.png)));
  if (user && own) return { img: own, tile: user.meta.tile, cols: user.meta.cols, keys: user.meta.keys, user: user.meta };
  const img = await image(sheetUrl);
  return img && { img, tile: pack.tile, cols: pack.cols, keys: pack.keys as Record<string, number>, user: null };
})();

export const textureSource = SHEET?.user ?? null;

const PX = SHEET?.tile ?? TILE;
const PAD = PX / 4;
const SLOT = PX + 2 * PAD;
const COLS = 24;
const SIZE = SLOT * COLS;

function draw(ctx: CanvasRenderingContext2D, scratch: CanvasRenderingContext2D, n: string, face: string, r: () => number): void {
  ctx.clearRect(0, 0, PX, PX);
  ctx.imageSmoothingEnabled = false;
  const i = SHEET && (SHEET.keys[`${n}|${face}`] ?? SHEET.keys[`${n}|side`]);
  if (SHEET && i !== undefined && i !== null) {
    ctx.drawImage(SHEET.img, (i % SHEET.cols) * SHEET.tile, Math.floor(i / SHEET.cols) * SHEET.tile, SHEET.tile, SHEET.tile, 0, 0, PX, PX);
    return;
  }
  scratch.clearRect(0, 0, TILE, TILE);
  paint(scratch, n, face, r);
  ctx.drawImage(scratch.canvas, 0, 0, TILE, TILE, 0, 0, PX, PX);
}

const paint: Painter = (ctx, n, face, r) => {
  const c = baseColor(n);
  ctx.clearRect(0, 0, TILE, TILE);
  if (n === "grass_block") {
    if (face === "top") return noise(ctx, [96, 158, 60], r, 0.16);
    noise(ctx, baseColor("dirt"), r);
    if (face === "side") for (let x = 0; x < TILE; x++) { const h = 3 + Math.floor(r() * 2); ctx.fillStyle = shade([96, 158, 60], 0.9 + r() * 0.2); ctx.fillRect(x, 0, 1, h); }
    return;
  }
  if (/_log$/.test(n) || n.startsWith("stripped_")) {
    if (face === "top" || face === "bottom") {
      const w = WOODS[woodOf(n) ?? "oak"];
      noise(ctx, w, r, 0.06);
      ctx.strokeStyle = shade(w, 0.75);
      for (const s of [3, 6]) ctx.strokeRect(s + 0.5, s + 0.5, TILE - 2 * s - 1, TILE - 2 * s - 1);
      ctx.strokeStyle = shade(c, 1);
      ctx.strokeRect(0.5, 0.5, TILE - 1, TILE - 1);
      return;
    }
    noise(ctx, c, r, 0.08);
    for (let x = 0; x < TILE; x += 3) { ctx.fillStyle = shade(c, 0.78); ctx.fillRect(x + Math.floor(r() * 2), 0, 1, TILE); }
    if (n.startsWith("birch")) for (let i = 0; i < 6; i++) { ctx.fillStyle = "#333"; ctx.fillRect(Math.floor(r() * 14), Math.floor(r() * 16), 2 + Math.floor(r() * 2), 1); }
    return;
  }
  if (/planks|_slab|_stairs|_fence|_door|_trapdoor|_button|_pressure_plate/.test(n) && woodOf(n)) {
    noise(ctx, c, r, 0.07);
    ctx.fillStyle = shade(c, 0.72);
    for (let y = 3; y < TILE; y += 4) ctx.fillRect(0, y, TILE, 1);
    for (let y = 0; y < TILE; y += 4) ctx.fillRect(((y * 5) % 13) + 1, y, 1, 3);
    if (n.endsWith("_door") || n.endsWith("_trapdoor")) { ctx.fillStyle = shade(c, 0.6); ctx.fillRect(0, 0, TILE, 1); ctx.fillRect(0, 0, 1, TILE); ctx.fillRect(TILE - 1, 0, 1, TILE); ctx.fillStyle = "rgba(20,20,20,0.6)"; ctx.fillRect(4, 3, 3, 3); ctx.fillRect(9, 3, 3, 3); }
    return;
  }
  if (/bricks|brick_/.test(n) || /stone_brick/.test(n)) {
    const mortar = /stone|mossy|prismarine/.test(n) ? shade(c, 0.6) : "rgb(170,160,150)";
    noise(ctx, c, r, 0.1);
    ctx.fillStyle = mortar;
    const rows = /stone|mossy/.test(n) ? 8 : 4;
    for (let y = rows - 1; y < TILE; y += rows) ctx.fillRect(0, y, TILE, 1);
    for (let row = 0; row * rows < TILE; row++) { const off = row % 2 ? TILE / 2 : 0; for (let x = off; x < TILE + 8; x += 8) ctx.fillRect((x % TILE), row * rows, 1, rows - 1); }
    if (n.includes("cracked")) { ctx.fillStyle = shade(c, 0.4); for (let i = 0; i < 8; i++) ctx.fillRect(4 + i, 5 + (i % 3), 1, 1); }
    if (n.includes("mossy")) for (let i = 0; i < 18; i++) { ctx.fillStyle = shade([80, 120, 50], 0.8 + r() * 0.4); ctx.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 2, 1); }
    if (n.includes("chiseled")) { ctx.strokeStyle = shade(c, 0.6); ctx.strokeRect(3.5, 3.5, 9, 9); ctx.strokeRect(6.5, 6.5, 3, 3); }
    return;
  }
  if (/cobble/.test(n)) {
    noise(ctx, c, r, 0.05);
    for (let i = 0; i < 14; i++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 14), w = 2 + Math.floor(r() * 4), h = 2 + Math.floor(r() * 3); ctx.fillStyle = shade(c, 0.8 + r() * 0.4); ctx.fillRect(x, y, w, h); ctx.fillStyle = shade(c, 0.55); ctx.fillRect(x, y + h, w, 1); }
    if (n.includes("mossy")) for (let i = 0; i < 20; i++) { ctx.fillStyle = shade([80, 120, 50], 0.8 + r() * 0.4); ctx.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 2, 1); }
    return;
  }
  if (n.endsWith("_ore")) {
    noise(ctx, baseColor("stone"), r, 0.12);
    const dot = n === "redstone_ore" ? [200, 30, 20] as RGB : c;
    for (let i = 0; i < 6; i++) { const x = 1 + Math.floor(r() * 12), y = 1 + Math.floor(r() * 12); ctx.fillStyle = shade(dot, 1.1); ctx.fillRect(x, y, 2, 2); ctx.fillStyle = shade(dot, 0.7); ctx.fillRect(x + 1, y + 1, 2, 1); }
    return;
  }
  if (/leaves/.test(n)) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { if (r() < 0.22) continue; ctx.fillStyle = shade(c, 0.75 + r() * 0.5); ctx.fillRect(x, y, 1, 1); }
    return;
  }
  if (/glass|iron_bars/.test(n)) {
    ctx.fillStyle = n === "iron_bars" ? "rgba(0,0,0,0)" : `rgba(${c[0]},${c[1]},${c[2]},0.25)`;
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.fillStyle = n === "iron_bars" ? "rgb(90,90,90)" : `rgba(255,255,255,0.85)`;
    if (n === "iron_bars") for (let x = 1; x < TILE; x += 4) ctx.fillRect(x, 0, 2, TILE);
    else { ctx.fillRect(0, 0, TILE, 1); ctx.fillRect(0, TILE - 1, TILE, 1); ctx.fillRect(0, 0, 1, TILE); ctx.fillRect(TILE - 1, 0, 1, TILE); ctx.fillRect(4, 3, 1, 3); ctx.fillRect(5, 2, 1, 2); }
    return;
  }
  if (n === "bookshelf") {
    if (face !== "side") { noise(ctx, WOODS.oak, r, 0.07); return; }
    noise(ctx, WOODS.oak, r, 0.05);
    for (const y of [1, 9]) for (let x = 1; x < 15; x += 2) { ctx.fillStyle = shade([[150, 40, 40], [40, 80, 150], [60, 120, 50], [180, 150, 60]][Math.floor(r() * 4)] as RGB, 0.9); ctx.fillRect(x, y, 2, 6); }
    return;
  }
  if (n === "redstone_lamp") {
    noise(ctx, face === "lit" ? [240, 190, 110] : [110, 70, 40], r, 0.12);
    ctx.strokeStyle = face === "lit" ? "rgb(255,230,160)" : "rgb(70,40,20)";
    ctx.strokeRect(2.5, 2.5, 11, 11);
    return;
  }
  if (n === "note_block") { noise(ctx, c, r, 0.08); ctx.fillStyle = "rgb(40,30,20)"; ctx.fillRect(5, 4, 2, 7); ctx.fillRect(7, 4, 4, 2); ctx.fillRect(9, 4, 2, 7); return; }
  if (n === "hay_block") { noise(ctx, c, r, 0.12); ctx.fillStyle = "rgb(120,60,20)"; if (face === "side") { ctx.fillRect(0, 4, TILE, 1); ctx.fillRect(0, 11, TILE, 1); } return; }
  if (n === "melon" || n === "pumpkin") { noise(ctx, c, r, 0.08); ctx.fillStyle = shade(c, 0.7); if (face === "side") for (let x = 1; x < TILE; x += 4) ctx.fillRect(x, 0, 1, TILE); return; }
  if (n === "cactus") { noise(ctx, c, r, 0.1); ctx.fillStyle = "rgb(30,60,20)"; for (let i = 0; i < 6; i++) ctx.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 1, 1); return; }
  if (n === "water" || n === "lava") {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { ctx.fillStyle = n === "water" ? `rgba(${c[0]},${c[1] + (r() * 30) | 0},${c[2]},0.72)` : shade(c, 0.85 + r() * 0.3); ctx.fillRect(x, y, 1, 1); }
    return;
  }
  if (/sand$|sandstone|snow|bone|smooth/.test(n)) {
    noise(ctx, c, r, n.includes("sandstone") ? 0.05 : 0.08);
    if (n.includes("sandstone") && face === "side") { ctx.fillStyle = shade(c, 0.85); ctx.fillRect(0, 4, TILE, 1); ctx.fillRect(0, 12, TILE, 1); }
    if (n.startsWith("chiseled")) { ctx.strokeStyle = shade(c, 0.7); ctx.strokeRect(3.5, 3.5, 9, 9); }
    return;
  }
  if (/wool|carpet/.test(n)) { noise(ctx, c, r, 0.07); ctx.fillStyle = shade(c, 0.85); for (let y = 1; y < TILE; y += 3) for (let x = (y % 2); x < TILE; x += 3) ctx.fillRect(x, y, 1, 1); return; }
  if (/glazed/.test(n)) { noise(ctx, c, r, 0.05); ctx.fillStyle = shade(c, 0.6); ctx.fillRect(2, 2, 5, 5); ctx.fillRect(9, 9, 5, 5); ctx.fillStyle = shade(c, 1.3); ctx.fillRect(9, 2, 5, 5); ctx.fillRect(2, 9, 5, 5); return; }
  if (/_block$/.test(n) && /gold|iron|lapis|diamond|redstone|coal/.test(n)) { noise(ctx, c, r, 0.06); ctx.fillStyle = shade(c, 1.25); ctx.fillRect(1, 1, 14, 1); ctx.fillRect(1, 1, 1, 14); ctx.fillStyle = shade(c, 0.7); ctx.fillRect(1, 14, 14, 1); ctx.fillRect(14, 1, 1, 14); return; }
  if (n === "mushroom_stem" || /mushroom_block/.test(n)) { noise(ctx, face === "top" ? c : [215, 205, 190], r, 0.08); if (face === "top") for (let i = 0; i < 5; i++) { ctx.fillStyle = "rgb(235,235,225)"; ctx.fillRect(Math.floor(r() * 13), Math.floor(r() * 13), 3, 3); } return; }
  if (n === "redstone_wire") { ctx.fillStyle = face === "lit" ? "rgb(255,40,20)" : "rgb(110,10,5)"; ctx.fillRect(6, 0, 4, TILE); ctx.fillRect(0, 6, TILE, 4); return; }
  if (/rail/.test(n)) {
    ctx.fillStyle = shade(WOODS.oak, 0.8); for (let y = 1; y < TILE; y += 4) ctx.fillRect(1, y, 14, 2);
    ctx.fillStyle = n === "powered_rail" ? "rgb(220,180,50)" : n === "detector_rail" ? "rgb(170,60,50)" : "rgb(160,160,160)"; ctx.fillRect(3, 0, 2, TILE); ctx.fillRect(11, 0, 2, TILE);
    return;
  }
  if (n === "ladder") { ctx.fillStyle = shade(c, 0.9); ctx.fillRect(2, 0, 2, TILE); ctx.fillRect(12, 0, 2, TILE); for (let y = 2; y < TILE; y += 4) ctx.fillRect(2, y, 12, 2); return; }
  if (n === "cobweb") { ctx.strokeStyle = "rgba(240,240,240,0.9)"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 16); ctx.moveTo(16, 0); ctx.lineTo(0, 16); ctx.moveTo(8, 0); ctx.lineTo(8, 16); ctx.moveTo(0, 8); ctx.lineTo(16, 8); ctx.stroke(); ctx.strokeRect(4.5, 4.5, 7, 7); return; }
  if (n === "vine") { for (let i = 0; i < 40; i++) { ctx.fillStyle = shade(c, 0.7 + r() * 0.5); ctx.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 2); } return; }
  if (n === "lily_pad") { ctx.fillStyle = shade(c, 0.8); ctx.beginPath(); ctx.arc(8, 8, 7, 0.3, Math.PI * 2 - 0.3); ctx.lineTo(8, 8); ctx.fill(); return; }
  if (n === "repeater") { noise(ctx, [160, 160, 160], r, 0.06); ctx.fillStyle = "rgb(150,20,10)"; ctx.fillRect(7, 2, 2, 12); return; }
  if (/torch/.test(n)) { ctx.fillStyle = "rgb(120,90,50)"; ctx.fillRect(7, 6, 2, 10); ctx.fillStyle = n.startsWith("redstone") ? "rgb(255,40,20)" : "rgb(255,210,80)"; ctx.fillRect(7, 4, 2, 2); return; }
  if (n === "short_grass" || n === "fern" || n === "dead_bush" || n === "sugar_cane") {
    for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(r() * 14); const h = 6 + Math.floor(r() * 9); ctx.fillStyle = shade(c, 0.75 + r() * 0.4); ctx.fillRect(x, TILE - h, 1, h); }
    return;
  }
  if (/mushroom$/.test(n)) { ctx.fillStyle = "rgb(220,210,190)"; ctx.fillRect(7, 9, 2, 6); ctx.fillStyle = shade(c, 1); ctx.fillRect(4, 6, 8, 3); return; }
  if (["poppy", "dandelion", "azure_bluet", "cornflower", "oxeye_daisy", "orange_tulip", "red_tulip", "blue_orchid", "lily_of_the_valley"].includes(n)) {
    ctx.fillStyle = "rgb(60,130,40)"; ctx.fillRect(7, 7, 2, 9); ctx.fillRect(5, 11, 2, 1); ctx.fillRect(9, 9, 2, 1);
    ctx.fillStyle = shade(c, 1); ctx.fillRect(5, 3, 6, 4); ctx.fillStyle = n === "oxeye_daisy" || n === "azure_bluet" ? "rgb(240,200,40)" : shade(c, 0.7); ctx.fillRect(7, 4, 2, 2);
    return;
  }
  noise(ctx, c, r, 0.12);
};

function canvas2d(size: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c.getContext("2d")!;
}

export class Atlas {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly slots = new Map<string, number>();
  private readonly tile: CanvasRenderingContext2D;
  private readonly scratch: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext("2d")!;
    this.ctx.imageSmoothingEnabled = false;
    this.tile = canvas2d(PX);
    this.scratch = canvas2d(TILE);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = PX > TILE;
    if (PX > TILE) this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.colorSpace = THREE.SRGBColorSpace;
  }

  uv(name: string, face: string): [number, number, number, number] {
    const key = `${name}|${face}`;
    let slot = this.slots.get(key);
    if (slot === undefined) {
      slot = this.slots.size;
      this.slots.set(key, slot);
      draw(this.tile, this.scratch, name, face, rng(hash(key)));
      this.place(slot);
      this.texture.needsUpdate = true;
    }
    const x = (slot % COLS) * SLOT + PAD;
    const y = Math.floor(slot / COLS) * SLOT + PAD;
    const e = 0.02;
    return [(x + e) / SIZE, 1 - (y + PX - e) / SIZE, (x + PX - e) / SIZE, 1 - (y + e) / SIZE];
  }

  private place(slot: number): void {
    const c = this.ctx, t = this.tile.canvas;
    const x = (slot % COLS) * SLOT, y = Math.floor(slot / COLS) * SLOT;
    const ix = x + PAD, iy = y + PAD, E = PX - 1;
    c.clearRect(x, y, SLOT, SLOT);
    c.drawImage(t, ix, iy);
    c.drawImage(t, 0, 0, 1, PX, x, iy, PAD, PX);
    c.drawImage(t, E, 0, 1, PX, ix + PX, iy, PAD, PX);
    c.drawImage(t, 0, 0, PX, 1, ix, y, PX, PAD);
    c.drawImage(t, 0, E, PX, 1, ix, iy + PX, PX, PAD);
    c.drawImage(t, 0, 0, 1, 1, x, y, PAD, PAD);
    c.drawImage(t, E, 0, 1, 1, ix + PX, y, PAD, PAD);
    c.drawImage(t, 0, E, 1, 1, x, iy + PX, PAD, PAD);
    c.drawImage(t, E, E, 1, 1, ix + PX, iy + PX, PAD, PAD);
  }

  private readonly swatches = new Map<string, string>();

  swatch(name: string, face = "side"): string {
    const key = `${name}|${face}`;
    const hit = this.swatches.get(key);
    if (hit) return hit;
    const c = canvas2d(PX);
    draw(c, this.scratch, name, face, rng(hash(key)));
    const url = c.canvas.toDataURL();
    this.swatches.set(key, url);
    return url;
  }
}

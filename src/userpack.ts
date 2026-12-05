import bundled from "./pack/blocks.json";
import bundledUrl from "./pack/blocks.png";
import allKeys from "../tools/texture-keys.json";

type RGB = [number, number, number];
export type Op = "copy" | "tint" | "overlay";
export interface Recipe { files: string[]; tint?: RGB; op: Op }

const GRASS: RGB = [0x91, 0xbd, 0x59];
const FOLIAGE: RGB = [0x77, 0xab, 0x2f];
const BIRCH: RGB = [0x80, 0xa7, 0x55];
const SPRUCE: RGB = [0x61, 0x99, 0x61];
const WATER: RGB = [0x3f, 0x76, 0xe4];
const LILY: RGB = [0x20, 0x80, 0x30];

const WOODS = ["oak", "spruce", "birch", "jungle", "dark_oak", "acacia"];
const LEAF_TINT: Record<string, RGB> = { birch: BIRCH, spruce: SPRUCE };
const TOP_SIDE: Record<string, [string, string]> = {
  cactus: ["cactus_top", "cactus_side"],
  dirt_path: ["dirt_path_top", "dirt_path_side"],
  bone_block: ["bone_block_top", "bone_block_side"],
  hay_block: ["hay_block_top", "hay_block_side"],
  melon: ["melon_top", "melon_side"],
  pumpkin: ["pumpkin_top", "pumpkin_side"],
  bookshelf: ["oak_planks", "bookshelf"],
  sandstone: ["sandstone_top", "sandstone"],
  chiseled_sandstone: ["sandstone_top", "chiseled_sandstone"],
  cut_sandstone: ["sandstone_top", "cut_sandstone"],
  smooth_sandstone: ["sandstone_top", "sandstone_top"],
  red_sandstone: ["red_sandstone_top", "red_sandstone"],
  chiseled_red_sandstone: ["red_sandstone_top", "chiseled_red_sandstone"],
  cut_red_sandstone: ["red_sandstone_top", "cut_red_sandstone"],
  smooth_red_sandstone: ["red_sandstone_top", "red_sandstone_top"],
};
const RENAMED: Record<string, string> = {
  snow_block: "snow",
  glass_pane: "glass",
  wall_torch: "torch",
  redstone_wall_torch: "redstone_torch",
  cauldron: "cauldron_side",
  lava: "lava_still",
};
const TINTED: Record<string, RGB> = { short_grass: GRASS, fern: GRASS, sugar_cane: GRASS, vine: FOLIAGE, lily_pad: LILY };

export function recipe(name: string, face: string): Recipe | null {
  if (name === "grass_block") return face === "top" ? { files: ["grass_block_top"], tint: GRASS, op: "tint" } : { files: ["dirt", "grass_block_side_overlay"], tint: GRASS, op: "overlay" };
  if (name === "water") return { files: ["water_still"], tint: WATER, op: "tint" };
  if (name === "redstone_lamp") return { files: [face === "lit" ? "redstone_lamp_on" : "redstone_lamp"], op: "copy" };
  if (name === "redstone_wire" || name === "repeater" || name === "lever" || name === "tripwire_hook" || name === "flower_pot") return null;
  if (name in TINTED) return { files: [name], tint: TINTED[name], op: "tint" };
  if (name in TOP_SIDE) return { files: [TOP_SIDE[name][face === "top" ? 0 : 1]], op: "copy" };
  if (name.endsWith("_carpet")) return { files: [name.replace(/_carpet$/, "_wool")], op: "copy" };
  if (name.endsWith("_stained_glass_pane")) return { files: [name.replace(/_pane$/, "")], op: "copy" };
  for (const w of WOODS) {
    if (name === `stripped_${w}_log`) return { files: [face === "top" ? `stripped_${w}_log_top` : `stripped_${w}_log`], op: "copy" };
    if (name === `${w}_log`) return { files: [face === "top" ? `${w}_log_top` : `${w}_log`], op: "copy" };
    if (name === `${w}_button` || name === `${w}_pressure_plate`) return { files: [`${w}_planks`], op: "copy" };
    if (name === `${w}_leaves`) return { files: [name], tint: LEAF_TINT[w] ?? FOLIAGE, op: "tint" };
  }
  if (name.endsWith("_door")) return { files: [`${name}_${face === "upper" ? "top" : "bottom"}`], op: "copy" };
  if (name === "stone_button") return { files: ["stone"], op: "copy" };
  return { files: [RENAMED[name] ?? name], op: "copy" };
}

const ROOT = "assets/minecraft/textures/block/";
const MAX_TILE = 64;

interface Entry { offset: number; method: number; size: number }

function readZip(buf: ArrayBuffer): Map<string, Entry> {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("This is not a zip or jar file.");
  let count = v.getUint16(eocd + 10, true);
  let at = v.getUint32(eocd + 16, true);
  if (at === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20;
    if (v.getUint32(loc, true) !== 0x07064b50) throw new Error("This zip file is too large to read.");
    const z = Number(v.getBigUint64(loc + 8, true));
    count = Number(v.getBigUint64(z + 32, true));
    at = Number(v.getBigUint64(z + 48, true));
  }
  const out = new Map<string, Entry>();
  const dec = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (v.getUint32(at, true) !== 0x02014b50) break;
    const method = v.getUint16(at + 10, true);
    const size = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true), extraLen = v.getUint16(at + 30, true), commentLen = v.getUint16(at + 32, true);
    const offset = v.getUint32(at + 42, true);
    const name = dec.decode(new Uint8Array(buf, at + 46, nameLen));
    if (name.startsWith(ROOT) && name.endsWith(".png")) out.set(name.slice(ROOT.length, -4), { offset, method, size });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function inflate(buf: ArrayBuffer, e: Entry): Promise<Blob> {
  const v = new DataView(buf);
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const raw = new Uint8Array(buf, start, e.size);
  if (e.method === 0) return new Blob([raw], { type: "image/png" });
  if (e.method !== 8) throw new Error("Unsupported compression in the zip file.");
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Blob([await new Response(stream).arrayBuffer()], { type: "image/png" });
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")!];
}

function tinted(img: CanvasImageSource, w: number, size: number, c: RGB): HTMLCanvasElement {
  const [cv, ctx] = canvas(size);
  ctx.imageSmoothingEnabled = w > size;
  ctx.drawImage(img, 0, 0, w, w, 0, 0, size, size);
  const d = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = (d.data[i] * c[0]) / 255;
    d.data[i + 1] = (d.data[i + 1] * c[1]) / 255;
    d.data[i + 2] = (d.data[i + 2] * c[2]) / 255;
  }
  ctx.putImageData(d, 0, 0);
  return cv;
}

export interface BuiltPack { meta: { tile: number; cols: number; keys: Record<string, number>; source: string; own: number; total: number }; png: Blob }

export async function buildPack(buf: ArrayBuffer, source: string): Promise<BuiltPack> {
  const files = readZip(buf);
  const probe = files.get("stone") ?? files.get("dirt");
  if (!probe) throw new Error("No block textures found. Pick a Minecraft .jar or a Java resource pack .zip (1.13 or newer).");
  const images = new Map<string, ImageBitmap | null>();
  const image = async (f: string) => {
    if (!images.has(f)) {
      const e = files.get(f);
      images.set(f, e ? await createImageBitmap(await inflate(buf, e)).catch(() => null) : null);
    }
    return images.get(f)!;
  };
  const tile = Math.max(16, Math.min(MAX_TILE, (await image(probe === files.get("stone") ? "stone" : "dirt"))?.width ?? 16));

  const base = await new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = bundledUrl; });
  const keys = allKeys as string[];
  const cols = 16;
  const [sheet, ctx] = canvas(cols * tile);
  sheet.height = Math.ceil(keys.length / cols) * tile;
  const out: Record<string, number> = {};
  let own = 0, n = 0;
  for (const key of keys) {
    const [name, face] = key.split("|");
    const x = (n % cols) * tile, y = Math.floor(n / cols) * tile;
    const r = recipe(name, face);
    const imgs = r ? await Promise.all(r.files.map(image)) : [];
    if (r && imgs.length && imgs.every(Boolean)) {
      const first = imgs[0]!;
      const w = first.width;
      ctx.imageSmoothingEnabled = w > tile;
      if (r.op === "tint") ctx.drawImage(tinted(first, w, tile, r.tint!), x, y);
      else ctx.drawImage(first, 0, 0, w, w, x, y, tile, tile);
      if (r.op === "overlay") { const o = imgs[1]!; ctx.drawImage(tinted(o, o.width, tile, r.tint!), x, y); }
      own++;
    } else {
      const i = (bundled.keys as Record<string, number>)[key];
      if (i === undefined) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(base, (i % bundled.cols) * bundled.tile, Math.floor(i / bundled.cols) * bundled.tile, bundled.tile, bundled.tile, x, y, tile, tile);
    }
    out[key] = n++;
  }
  const png = await new Promise<Blob>((done) => sheet.toBlob((b) => done(b!), "image/png"));
  return { meta: { tile, cols, keys: out, source, own, total: keys.length }, png };
}

const DB = "adventure-builder";
const STORE = "textures";

function db(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => done(r.result);
    r.onerror = () => fail(r.error);
  });
}

export async function savePack(p: BuiltPack | null): Promise<void> {
  const d = await db();
  await new Promise<void>((done, fail) => {
    const t = d.transaction(STORE, "readwrite");
    if (p) t.objectStore(STORE).put(p, "sheet");
    else t.objectStore(STORE).delete("sheet");
    t.oncomplete = () => done();
    t.onerror = () => fail(t.error);
  });
}

export async function loadPack(): Promise<BuiltPack | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const d = await db();
    return await new Promise((done) => {
      const r = d.transaction(STORE).objectStore(STORE).get("sheet");
      r.onsuccess = () => done((r.result as BuiltPack) ?? null);
      r.onerror = () => done(null);
    });
  } catch {
    return null;
  }
}

const VERSION = "1.21.11";

export async function fetchMinecraft(progress: (text: string) => void): Promise<{ buf: ArrayBuffer; version: string }> {
  progress(`Asking Mojang for Minecraft ${VERSION}…`);
  const manifest = await (await fetch("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")).json();
  const entry = manifest.versions.find((v: { id: string }) => v.id === VERSION);
  if (!entry) throw new Error(`Mojang no longer lists Minecraft ${VERSION}.`);
  const meta = await (await fetch(entry.url)).json();
  const { url, size, sha1 } = meta.downloads.client as { url: string; size: number; sha1: string };
  const id = VERSION;
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Mojang's server answered ${res.status}.`);
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    progress(`Downloading Minecraft ${id} from Mojang: ${Math.round((got / size) * 100)}%`);
  }
  const all = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-1", all))].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (sum !== sha1) throw new Error("The download from Mojang did not match its checksum. Try again.");
  return { buf: all.buffer, version: id };
}

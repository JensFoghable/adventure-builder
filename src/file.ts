import { BLOCKS, MOBS } from "./blocks";
import { parseState } from "./state";
import { Adventure, AIR, PRESETS } from "./world";

export function checkFile(a: Adventure) {
  if (a?.format !== "earthforge-adventure" || a.version !== 1) throw new Error("not an adventure file");
  const preset = PRESETS.find((p) => p.ring[0] === a.plate?.ring?.[0] && p.ring[1] === a.plate.ring[1] && p.opening[0] === a.plate.opening?.[0] && p.opening[1] === a.plate.opening[1]);
  if (!preset) throw new Error("unknown plate size");
  if (!Number.isInteger(a.plate.depth) || a.plate.depth < 4 || a.plate.depth > 24 || !Number.isInteger(a.plate.height) || a.plate.height < 1 || a.plate.height > 24) throw new Error("plate depth or height out of range");
  for (const s of a.blocks?.palette ?? []) if (s !== AIR && !BLOCKS.has(parseState(s).name)) throw new Error(`unknown block ${s}`);
  if (!Array.isArray(a.blocks?.cells) || a.blocks.cells.length > 40000) throw new Error("bad block list");
  if (!Array.isArray(a.mobs) || a.mobs.length > 64 || a.mobs.some((m) => !MOBS.some((x) => x.id === m.id))) throw new Error("unknown or too many mobs");
  if (!Array.isArray(a.rules) || !Array.isArray(a.start)) throw new Error("bad triggers");
  a.meta.name = String(a.meta?.name ?? "").slice(0, 48);
  a.meta.author = String(a.meta?.author ?? "").slice(0, 40);
}

export const RARITIES = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"];
export const LICENSE = "CC-BY-SA-4.0";
export const MAX_BODY = 2 * 1024 * 1024;

const RINGS = [12, 16, 20];
const STATE = /^[a-z0-9_.:/\-\[\]=,]{1,200}$/;
const isInt = (v) => Number.isInteger(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isPos = (p) => Array.isArray(p) && p.length === 3 && p.every(isNum);

export function checkAdventure(a) {
  const err = (m) => ({ ok: false, error: m });
  if (!a || typeof a !== "object" || Array.isArray(a)) return err("The file is not an adventure.");
  if (a.format !== "earthforge-adventure" || a.version !== 1) return err("Not an Adventure Builder file (format or version).");
  const meta = a.meta;
  if (!meta || typeof meta !== "object") return err("The adventure has no meta block.");
  if (typeof meta.name !== "string" || !meta.name.trim()) return err("The adventure needs a name.");
  if (meta.name.length > 48) return err("The name can be at most 48 characters.");
  if (typeof meta.author !== "string" || !meta.author.trim()) return err("The adventure needs an author.");
  if (meta.author.length > 40) return err("The author can be at most 40 characters.");
  if (!RARITIES.includes(meta.rarity)) return err("The rarity must be COMMON, UNCOMMON, RARE, EPIC or LEGENDARY.");
  if (meta.description !== undefined && (typeof meta.description !== "string" || meta.description.length > 4000)) return err("The description is too long.");
  if (meta.license !== LICENSE) return err(`The adventure must be shared under ${LICENSE}.`);

  const p = a.plate;
  if (!p || typeof p !== "object") return err("The adventure has no plate.");
  if (!Array.isArray(p.ring) || p.ring.length !== 2 || !Array.isArray(p.opening) || p.opening.length !== 2) return err("Bad plate size.");
  const [W, D] = p.ring;
  const [hx, hz] = p.opening;
  if (!isInt(W) || !isInt(D) || !isInt(hx) || !isInt(hz)) return err("Bad plate size.");
  if (W !== D || !RINGS.includes(W) || hx < 2 || hz < 2 || hx > W - 4 || hz > D - 4 || hx % 2 || hz % 2) return err(`A ${W}x${D} plate with a ${hx}x${hz} hole is not a size we can build.`);
  if (!isInt(p.depth) || p.depth < 4 || p.depth > 20) return err("The plate depth must be 4 to 20.");
  if (!isInt(p.height) || p.height < 1 || p.height > 20) return err("The plate height must be 1 to 20.");

  const b = a.blocks;
  if (!b || !Array.isArray(b.palette) || !Array.isArray(b.cells)) return err("The block data is missing.");
  if (b.palette.length > 512 || b.palette.some((s) => typeof s !== "string" || !STATE.test(s))) return err("Bad block palette.");
  if (b.cells.length > 40000) return err("Too many blocks.");
  for (const c of b.cells) {
    if (!Array.isArray(c) || c.length !== 4 || !c.every(isInt) || c[3] < 0 || c[3] >= b.palette.length) return err("Bad block cell.");
    if (c[0] < -W / 2 || c[0] >= W / 2 || c[2] < -D / 2 || c[2] >= D / 2 || c[1] < -p.depth || c[1] > p.height) return err("A block is outside the plate.");
  }

  if (a.chest !== null && (!a.chest || !isPos(a.chest.pos) || typeof a.chest.cover !== "string" || a.chest.cover.length > 200)) return err("Bad chest.");
  if (!Array.isArray(a.mobs)) return err("Bad mob list.");
  if (a.mobs.length > 64) return err("At most 64 mobs.");
  for (const m of a.mobs) if (!m || typeof m.id !== "string" || !STATE.test(m.id) || !isPos(m.pos) || !isNum(m.yaw)) return err("Bad mob.");
  if (!Array.isArray(a.start) || a.start.length > 200 || a.start.some((x) => !x || typeof x !== "object")) return err("Bad start actions.");
  if (!Array.isArray(a.rules) || a.rules.length > 200) return err("Bad triggers.");
  for (const r of a.rules) if (!r || typeof r.id !== "string" || r.id.length > 80 || !r.when || typeof r.when !== "object" || !Array.isArray(r.then) || r.then.length > 200) return err("Bad trigger.");
  return { ok: true };
}

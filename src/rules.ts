import { CARRIER, MOBS, info, mobInfo } from "./blocks";
import { matches, parseState, prettyName } from "./state";
import { Action, Adventure, AIR, CAVE_AIR, CellTest, Rule, SOUNDS, Vec3, World } from "./world";

export function describeWhen(rule: Rule): string {
  const parts: string[] = [];
  const b = rule.when.blocks;
  if (b) {
    const n = b.cells.length;
    const min = b.min ?? n;
    const first = b.cells[0];
    const what = first ? describeCell(first) : "";
    parts.push(n === 1 ? what : `${min === n ? "all" : min} of ${n} block checks hold${b.latch ? " (once is enough)" : ""}`);
  }
  if (rule.when.mobsCleared === true) parts.push("all hostile mobs are defeated");
  else if (rule.when.mobsCleared) parts.push("the hostile mobs in an area are defeated");
  return parts.join(" and ") || "nothing (fires right away)";
}

export function describeCell(c: CellTest): string {
  const at = `at ${c.pos.join(" ")}`;
  const list = (v: string | string[]) => (Array.isArray(v) ? v : [v]).map(describeState).join(" or ");
  if (c.is === AIR) return `the block ${at} is mined away`;
  if (c.not === AIR) return `something is put ${at}`;
  if (c.is !== undefined) return `${list(c.is)} ${at}`;
  return `not ${list(c.not!)} ${at}`;
}

export function describeState(s: string): string {
  if (s === AIR) return "air (block removed)";
  if (s === CAVE_AIR) return "opened by a trigger";
  const name = prettyName(s);
  if (s.includes("powered=true")) return `${name} on`;
  if (s.includes("lit=true")) return `${name} lit`;
  if (s.includes("open=true")) return `${name} open`;
  return name;
}

export function describeAction(a: Action): string {
  if ("chest" in a) return "the adventure chest appears";
  if ("setBlocks" in a) return a.setBlocks.cells.length === 1 ? `set ${describeState(a.setBlocks.cells[0].block)} at ${a.setBlocks.cells[0].pos.join(" ")}` : `change ${a.setBlocks.cells.length} blocks`;
  if ("sound" in a) return `play ${(SOUNDS.find((s) => s.id === a.sound.sound)?.label ?? a.sound.sound).toLowerCase()} sound at ${a.sound.pos.map((v) => +v.toFixed(1)).join(" ")}`;
  return `spawn ${prettyName(a.summon.entity)} at ${a.summon.pos.map((v) => +v.toFixed(1)).join(" ")}`;
}

export function cellHolds(world: World, c: CellTest): boolean {
  const actual = world.isCaveAir(c.pos[0], c.pos[1], c.pos[2]) ? CAVE_AIR : world.get(c.pos[0], c.pos[1], c.pos[2]);
  const want = c.is ?? c.not!;
  const list = Array.isArray(want) ? want : [want];
  const any = list.some((w) => matches(actual, w));
  return c.is !== undefined ? any : !any;
}

export interface Issue {
  level: "error" | "warn";
  text: string;
}

export const VALUABLE = /^minecraft:((gold|iron|diamond|emerald|lapis|redstone|coal|copper|netherite)_block|raw_[a-z]+_block|[a-z_]*_ore|glowstone|redstone_lamp|iron_(door|trapdoor|bars)|(powered_|detector_|activator_)?rail|cauldron|anvil|chipped_anvil|damaged_anvil|hopper)$/;
const STORAGE = /_block$/;

export function valuableBlocks(adv: Adventure, world: World): Map<string, number> {
  const count = new Map<string, number>();
  const add = (state: string) => {
    const name = parseState(state).name;
    if (VALUABLE.test(name)) count.set(name, (count.get(name) ?? 0) + 1);
  };
  world.forEach((_x, _y, _z, s) => add(s));
  for (const r of adv.rules) for (const a of r.then) if ("setBlocks" in a) for (const c of a.setBlocks.cells) add(c.block);
  if (adv.chest?.cover) add(adv.chest.cover);
  return count;
}

export function validate(adv: Adventure, world: World): Issue[] {
  const out: Issue[] = [];
  if (!adv.meta.name.trim()) out.push({ level: "error", text: "Give the adventure a name." });
  if (!adv.meta.author.trim()) out.push({ level: "error", text: "Write your player name under Made by, so you get the credit for this adventure." });
  if (adv.meta.name.length > 48) out.push({ level: "error", text: "The name can be at most 48 characters." });
  if (!adv.chest) out.push({ level: "error", text: "Place the adventure chest." });
  if (adv.chest) {
    const [x, y, z] = adv.chest.pos;
    if (!world.inside(x, y, z)) out.push({ level: "error", text: "The chest is outside the plate." });
    const below = world.get(x, y - 1, z);
    if (below === AIR || !info(below)?.solid) out.push({ level: "warn", text: "The chest has nothing solid under it." });
    const hasChestRule = adv.rules.some((r) => r.then.some((a) => "chest" in a));
    if (!hasChestRule) out.push({ level: "warn", text: "No rule shows the chest, so it is there from the start. That is fine for a simple dig-to-find adventure." });
    if (hasChestRule && !adv.chest.cover) out.push({ level: "error", text: "A hidden chest needs a cover block, the block that fills its cell until the trigger fires." });
    if (!hasChestRule && adv.rules.some((r) => r.when.mobsCleared)) out.push({ level: "error", text: "A trigger waits for monsters, but no trigger shows the chest. The server needs the chest to be hidden first, so add \"Show the chest\" to a trigger." });
    if (world.get(x, y, z) !== AIR) out.push({ level: "error", text: "Something is built in the chest's spot." });
    if (!world.inOpening(x, z)) out.push({ level: "warn", text: "The chest is under the deck, outside the hole. Our import tool wants it inside the hole for now." });
  }
  const ids = new Set<string>();
  for (const r of adv.rules) {
    if (ids.has(r.id)) out.push({ level: "error", text: `Two rules are named "${r.id}".` });
    ids.add(r.id);
    if (!r.when.blocks && !r.when.mobsCleared) out.push({ level: "error", text: `Rule "${r.id}" has no condition.` });
    if (!r.then.length) out.push({ level: "error", text: `Rule "${r.id}" does nothing.` });
    if (r.when.blocks && !r.when.blocks.cells.length) out.push({ level: "error", text: `Rule "${r.id}" has no block checks.` });
    if (r.when.mobsCleared && !adv.mobs.some((m) => MOBS.find((x) => x.id === m.id)?.hostile) && !adv.rules.flatMap((x) => x.then).concat(adv.start).some((a) => "summon" in a)) out.push({ level: "warn", text: `Rule "${r.id}" waits for hostile mobs, but there are none. On the server it fires after about a minute.` });
  }
  if (adv.mobs.length > 64) out.push({ level: "error", text: "At most 64 mobs and animals." });
  const blocked = (id: string, p: Vec3): boolean => {
    const [w, h, d] = mobInfo(id).size;
    const e = 0.01;
    for (let x = Math.floor(p[0] - w / 2 + e); x <= Math.floor(p[0] + w / 2 - e); x++)
      for (let y = Math.floor(p[1] + e); y <= Math.floor(p[1] + h - e); y++)
        for (let z = Math.floor(p[2] - d / 2 + e); z <= Math.floor(p[2] + d / 2 - e); z++) {
          const s = world.get(x, y, z);
          if (s !== AIR && info(s)?.solid) return true;
        }
    return false;
  };
  for (const m of adv.mobs) if (blocked(m.id, m.pos)) out.push({ level: "error", text: `${prettyName(m.id)} at ${m.pos.map((v) => v.toFixed(1)).join(" ")} is stuck in a block and would suffocate.` });
  for (const r of adv.rules) for (const a of r.then) if ("summon" in a && blocked(a.summon.entity, a.summon.pos)) out.push({ level: "warn", text: `Rule "${r.id}" spawns ${prettyName(a.summon.entity).toLowerCase()} where it is stuck in a block (as the plate is now).` });
  const valuable = valuableBlocks(adv, world);
  const total = [...valuable.values()].reduce((a, b) => a + b, 0);
  if ([...valuable.keys()].some((n) => STORAGE.test(n)) || total > 12) {
    const list = [...valuable].map(([n, c]) => `${c} ${prettyName(n).toLowerCase()}`).join(", ");
    out.push({ level: "warn", text: `Players keep everything they mine, and this adventure gives away valuable blocks: ${list}. Build with wool, concrete or stone, and keep ores and gold to a few.` });
  }
  return out;
}

export function toDefinition(adv: Adventure, templateId: string, offsetY: number): unknown {
  const shift = (p: Vec3): Vec3 => [p[0], p[1] + offsetY, p[2]];
  const mapAction = (a: Action): Action => {
    if ("setBlocks" in a) return { setBlocks: { cells: a.setBlocks.cells.map((c) => ({ pos: shift(c.pos), block: c.block })) } };
    if ("summon" in a) return { summon: { entity: a.summon.entity, pos: shift(a.summon.pos) } };
    if ("sound" in a) return { sound: { ...a.sound, pos: shift(a.sound.pos) } };
    return a;
  };
  return {
    format: 1,
    template: templateId,
    name: adv.meta.name,
    chest: adv.chest ? { pos: shift(adv.chest.pos), carrier: CARRIER[adv.meta.rarity], ...(adv.chest.cover && adv.rules.some((r) => r.then.some((a) => "chest" in a)) ? { cover: adv.chest.cover } : {}) } : undefined,
    start: adv.start.map(mapAction),
    rules: adv.rules.map((r) => ({
      id: r.id,
      when: {
        ...(r.when.blocks ? { blocks: { cells: r.when.blocks.cells.map((c) => ({ ...c, pos: shift(c.pos) })), ...(r.when.blocks.min !== undefined ? { min: r.when.blocks.min } : {}), ...(r.when.blocks.latch ? { latch: true } : {}) } } : {}),
        ...(r.when.mobsCleared === true ? { mobsCleared: true } : r.when.mobsCleared ? { mobsCleared: { within: r.when.mobsCleared.within.map(shift) } } : {}),
      },
      then: r.then.map(mapAction),
    })),
  };
}

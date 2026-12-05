import { info, mobInfo, MOBS, CARRIER } from "../blocks";
import { parseState, withProps, shortName } from "../state";
import { cellHolds, validate, valuableBlocks } from "../rules";
import { AIR, CAVE_AIR, Rule, SOUNDS, Vec3, World } from "../world";
import { Level, Step } from "./kit";
import allowed from "../allowed.json";

const ALLOWED = new Set<string>(allowed as string[]);
const SAMPLES = 6;
const MAX_REACH = 11;

const FACE: Record<string, Vec3> = { north: [0, 0, -1], south: [0, 0, 1], east: [1, 0, 0], west: [-1, 0, 0] };

function supportOf(s: string, x: number, y: number, z: number): Vec3 | null {
  const n = shortName(s);
  const p = parseState(s).props;
  if (n === "lever" || n.endsWith("_button")) {
    if (p.face === "floor") return [x, y - 1, z];
    if (p.face === "ceiling") return [x, y + 1, z];
    const f = FACE[p.facing];
    return [x - f[0], y, z - f[2]];
  }
  if (n === "wall_torch" || n === "redstone_wall_torch" || n === "ladder") {
    const f = FACE[p.facing];
    return [x - f[0], y, z - f[2]];
  }
  if (n === "torch" || n === "redstone_torch" || n.endsWith("_carpet") || n.endsWith("rail") || n === "redstone_wire" || n.endsWith("_pressure_plate") || n === "flower_pot" || n.startsWith("potted_") || (info(s)?.shape === "cross" && n !== "cobweb")) return [x, y - 1, z];
  return null;
}

function solidAt(w: World, p: Vec3): boolean {
  const s = w.get(...p);
  if (s === "deck") return true;
  if (s === AIR) return false;
  const b = info(s);
  return !!b && b.solid && supportOf(s, ...p) === null;
}

export class Sim {
  readonly w: World;
  readonly fired: string[] = [];
  readonly problems: string[] = [];
  private readonly trueSamples = new Map<string, number>();
  private readonly latched = new Map<string, boolean[]>();
  chestShown = false;
  readonly buried: boolean;
  private readonly bag = new Map<string, number>();
  private alive = 0;
  private seen = false;
  private samples = 0;

  constructor(private readonly level: Level) {
    this.w = level.world.clone();
    const chest = level.adventure.chest;
    this.buried = !level.adventure.rules.some((r) => r.then.some((a) => "chest" in a));
    if (chest && this.buried) {
      this.w.set(...chest.pos, CARRIER[level.adventure.meta.rarity]);
      this.chestShown = true;
    } else if (chest && chest.cover) this.w.set(...chest.pos, chest.cover);
    this.alive = level.adventure.mobs.filter((m) => mobInfo(m.id).hostile).length;
    this.seen = this.alive > 0;
  }

  private cleared(): boolean {
    return this.alive === 0 && (this.seen || this.samples >= 240);
  }

  found(): boolean {
    if (!this.chestShown) return false;
    return !this.buried || sight(this.w, this.level.adventure.chest!.pos) !== null;
  }

  pop(): void {
    let again = true;
    while (again) {
      again = false;
      this.w.forEach((x, y, z, s) => {
        if (s === "deck") return;
        const sup = supportOf(s, x, y, z);
        if (sup && !solidAt(this.w, sup)) { this.w.set(x, y, z, AIR); again = true; }
      });
    }
  }

  private run(rule: Rule): void {
    for (const a of rule.then) {
      if ("setBlocks" in a) for (const c of a.setBlocks.cells) {
        const name = parseState(c.block).name;
        if (!ALLOWED.has(name) && c.block !== AIR && c.block !== CAVE_AIR) this.problems.push(`rule ${rule.id} sets ${c.block}, which is not allowed`);
        const sup = supportOf(c.block, ...c.pos);
        this.w.set(...c.pos, c.block);
        if (sup && !solidAt(this.w, sup)) this.problems.push(`rule ${rule.id} places ${c.block} at ${c.pos} with nothing to hold it`);
      }
      else if ("summon" in a) {
        if (!MOBS.some((m) => m.id === a.summon.entity)) this.problems.push(`rule ${rule.id} summons ${a.summon.entity}`);
        if (this.blocked(a.summon.entity, a.summon.pos)) this.problems.push(`rule ${rule.id} summons ${a.summon.entity} into a block at ${a.summon.pos}`);
        if (mobInfo(a.summon.entity).hostile) { this.alive++; this.seen = true; }
      } else if ("sound" in a) {
        if (!SOUNDS.some((s) => s.id === a.sound.sound)) this.problems.push(`rule ${rule.id} plays ${a.sound.sound}, which phones do not get`);
      } else if ("chest" in a) {
        this.w.set(...this.level.adventure.chest!.pos, CARRIER[this.level.adventure.meta.rarity]);
        this.chestShown = true;
      }
    }
    this.pop();
  }

  blocked(id: string, p: Vec3): boolean {
    const [sw, sh, sd] = mobInfo(id).size;
    const e = 0.01;
    for (let x = Math.floor(p[0] - sw / 2 + e); x <= Math.floor(p[0] + sw / 2 - e); x++)
      for (let y = Math.floor(p[1] + e); y <= Math.floor(p[1] + sh - e); y++)
        for (let z = Math.floor(p[2] - sd / 2 + e); z <= Math.floor(p[2] + sd / 2 - e); z++) {
          const s = this.w.get(x, y, z);
          if (s === "deck" || (s !== AIR && info(s)?.solid)) return true;
          if (s !== AIR && !info(s)) return true;
        }
    return false;
  }

  sample(): void {
    this.samples++;
    for (const rule of this.level.adventure.rules) {
      if (this.fired.includes(rule.id)) continue;
      const mobs = !rule.when.mobsCleared || this.cleared();
      const b = rule.when.blocks;
      if (!b) {
        if (mobs) { this.run(rule); this.fired.push(rule.id); }
        continue;
      }
      const lat = this.latched.get(rule.id) ?? b.cells.map(() => false);
      let matched = 0;
      b.cells.forEach((c, i) => {
        let ok = cellHolds(this.w, c);
        if (b.latch) { lat[i] = lat[i] || ok; ok = lat[i]; }
        if (ok) matched++;
      });
      this.latched.set(rule.id, lat);
      if (matched < (b.min ?? b.cells.length)) { this.trueSamples.set(rule.id, 0); continue; }
      const t = (this.trueSamples.get(rule.id) ?? 0) + 1;
      this.trueSamples.set(rule.id, t);
      if (mobs && (b.latch || t >= 2)) { this.run(rule); this.fired.push(rule.id); }
    }
  }

  settle(): string[] {
    const before = this.fired.length;
    for (let i = 0; i < SAMPLES; i++) this.sample();
    return this.fired.slice(before);
  }

  act(step: Step): void {
    const s = this.w.get(...step.pos);
    if (step.act === "pull") {
      if (shortName(s) !== "lever") { this.problems.push(`step "${step.note}": ${step.pos} holds ${s}, not a lever`); return; }
      this.w.set(...step.pos, withProps(s, { powered: parseState(s).props.powered === "true" ? "false" : "true" }));
    } else if (step.act === "place") {
      const name = parseState(step.block ?? "").name;
      if (s !== AIR) { this.problems.push(`step "${step.note}": ${step.pos} holds ${s}, nothing can be placed there`); return; }
      const have = this.bag.get(name) ?? 0;
      if (!have) { this.problems.push(`step "${step.note}": placing ${name} without having mined one`); return; }
      this.bag.set(name, have - 1);
      this.w.set(...step.pos, step.block!);
    } else if (step.act === "kill") {
      if (!this.alive) this.problems.push(`step "${step.note}": no monster is left to fight`);
      this.alive = 0;
    } else if (step.act === "cart") {
      if (shortName(s) !== "detector_rail") { this.problems.push(`step "${step.note}": ${step.pos} holds ${s}, not a detector rail`); return; }
      this.w.set(...step.pos, withProps(s, { powered: "true" }));
    } else {
      if (s === AIR || s === "deck") { this.problems.push(`step "${step.note}": nothing to break at ${step.pos}`); return; }
      const name = parseState(s).name;
      this.bag.set(name, (this.bag.get(name) ?? 0) + 1);
      this.w.set(...step.pos, AIR);
      this.pop();
    }
  }
}

const thin = (s: string) => { const sh = info(s)?.shape; return sh === "small" || sh === "torch" || sh === "flat"; };

function traverse(w: World, from: Vec3, to: Vec3, target: Vec3): boolean {
  let [x, y, z] = from.map(Math.floor) as Vec3;
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  const step = d.map((v) => (v > 0 ? 1 : v < 0 ? -1 : 0));
  const tDelta = d.map((v) => (v !== 0 ? Math.abs(len / v) : Infinity));
  const tMax = [0, 1, 2].map((i) => {
    if (d[i] === 0) return Infinity;
    const cell = [x, y, z][i];
    const edge = d[i] > 0 ? cell + 1 : cell;
    return Math.abs((edge - from[i]) / d[i]) * len;
  });
  for (let n = 0; n < 200; n++) {
    const axis = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : tMax[1] < tMax[2] ? 1 : 2;
    if (tMax[axis] > len) return false;
    if (axis === 0) x += step[0]; else if (axis === 1) y += step[1]; else z += step[2];
    tMax[axis] += tDelta[axis];
    if (x === target[0] && y === target[1] && z === target[2]) return true;
    const s = w.get(x, y, z);
    if (s !== AIR && !thin(s)) return false;
  }
  return false;
}

export function sight(w: World, target: Vec3): { dist: number; eye: Vec3 } | null {
  const [tx, ty, tz] = target;
  let best: { dist: number; eye: Vec3 } | null = null;
  const faces: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const aims: Vec3[] = [];
  for (const f of faces) {
    { const n = w.get(tx + f[0], ty + f[1], tz + f[2]); if (n !== AIR && !thin(n)) continue; }
    for (const [u, v] of [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
      const p: number[] = [tx + 0.5, ty + 0.5, tz + 0.5];
      const free = [0, 1, 2].filter((i) => f[i] === 0);
      for (let i = 0; i < 3; i++) if (f[i] !== 0) p[i] += f[i] * 0.45;
      p[free[0]] += u; p[free[1]] += v;
      aims.push(p as Vec3);
    }
  }
  for (let ex = -12; ex <= 11; ex++)
    for (let ez = -12; ez <= 11; ez++)
      for (const ey of [1.6, 2.2, 2.8]) {
        const eye: Vec3 = [ex + 0.5, ey, ez + 0.5];
        if (w.get(ex, Math.floor(ey), ez) !== AIR) continue;
        for (const a of aims) {
          const dist = Math.hypot(a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]);
          if (dist > MAX_REACH || (best && dist >= best.dist)) continue;
          if (traverse(w, eye, a, target)) best = { dist, eye };
        }
      }
  return best;
}

export function prove(level: Level): { ok: boolean; lines: string[] } {
  const lines: string[] = [];
  const errors: string[] = [];
  const adv = level.adventure;
  const say = (s: string) => lines.push(s);
  const fail = (s: string) => { errors.push(s); lines.push("FAIL " + s); };

  for (const i of validate(adv, level.world)) (i.level === "error" ? fail : say)(`validate ${i.level}: ${i.text}`);

  const w = level.world;
  let leaves = 0, plants = 0, unknown = new Set<string>();
  w.forEach((x, y, z, s) => {
    if (s === "deck") return;
    const n = parseState(s).name;
    if (n !== "minecraft:bedrock" && !ALLOWED.has(n)) unknown.add(n);
    if (/leaves/.test(s) && !s.includes("persistent=true")) leaves++;
    if (info(s)?.shape === "cross" && !/cobweb/.test(s)) plants++;
    if (/lava|water/.test(s)) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) if (w.get(x + dx, y + dy, z + dz) === AIR) fail(`liquid at ${[x, y, z]} can run into ${[x + dx, y + dy, z + dz]}`);
    if (/^minecraft:([a-z_]+_)?(sand|gravel|concrete_powder)$/.test(n)) {
      const below = w.get(x, y - 1, z);
      if (below === AIR || /water|lava/.test(below) || info(below)?.shape === "cross") fail(`${s} at ${[x, y, z]} would fall`);
    }
    const sup = supportOf(s, x, y, z);
    if (sup && !solidAt(w, sup)) fail(`${s} at ${[x, y, z]} has nothing to hold it`);
  });
  if (unknown.size) fail("blocks phones do not have: " + [...unknown].join(", "));
  if (leaves) fail(`${leaves} leaves would decay`);
  if (plants) fail(`${plants} plants would pop`);
  const valuable = valuableBlocks(adv, w);
  const over = [...valuable].filter(([n, c]) => c > (level.allow?.[n] ?? 0));
  if (over.length) fail("valuable blocks players would mine and keep: " + over.map(([n, c]) => `${c} ${n} (allowed ${level.allow?.[n] ?? 0})`).join(", "));
  else if (valuable.size) say("valuable blocks within the allowance: " + [...valuable].map(([n, c]) => `${c} ${n}`).join(", "));
  for (const r of adv.rules) {
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(r.id)) fail(`rule id ${r.id}`);
    for (const a of r.then) if ("setBlocks" in a && a.setBlocks.cells.length > 512) fail(`rule ${r.id} sets more than 512 cells`);
    if (r.then.length > 64) fail(`rule ${r.id} has more than 64 actions`);
    if ((r.when.blocks?.cells.length ?? 0) > 256) fail(`rule ${r.id} checks more than 256 cells`);
  }
  say(`cells ${adv.blocks.cells.length}, mobs ${adv.mobs.length}, rules ${adv.rules.length}`);

  const quiet = new Sim(level);
  for (let i = 0; i < 260; i++) quiet.sample();
  if (quiet.fired.length) fail(`rules fire in the untouched world: ${quiet.fired}`);

  const run = (s: Sim, step: Step): string[] => {
    s.act(step);
    const got = s.settle();
    if (step.act === "cart" && !step.stays) {
      s.w.set(...step.pos, withProps(s.w.get(...step.pos), { powered: "false" }));
      got.push(...s.settle());
    }
    return got;
  };
  for (const r of level.reach ?? []) {
    const seen = sight(new Sim(level).w, r.pos);
    (seen ? say : fail)(`reach: ${r.note} at ${r.pos} ${seen ? "seen from " + seen.dist.toFixed(1) : "cannot be seen within " + MAX_REACH}`);
  }
  for (const h of level.hidden ?? []) {
    const seen = sight(new Sim(level).w, h.pos);
    (seen ? fail : say)(`hidden: ${h.note} at ${h.pos} ${seen ? "can be seen from " + seen.dist.toFixed(1) + " before anything is broken" : "cannot be seen at the start"}`);
  }
  const sim = new Sim(level);
  sim.settle();
  for (const step of level.solve) {
    const seen = step.act === "cart" || step.act === "kill" ? { dist: 0, eye: step.pos } : sight(sim.w, step.pos);
    if (!seen) fail(`solve: cannot see ${step.note} at ${step.pos} from above within ${MAX_REACH}`);
    const got = run(sim, step);
    const want = step.fires ?? [];
    const ok = got.length === want.length && want.every((r) => got.includes(r));
    (ok ? say : fail)(`solve: ${step.act} ${step.note} at ${step.pos} (seen ${seen ? seen.dist.toFixed(1) : "-"}) -> fired [${got}]${ok ? "" : ", wanted [" + want + "]"}`);
  }
  if (sim.buried) {
    const start = new Sim(level);
    if (start.found()) fail("the buried chest can be seen before any digging");
    else say("the buried chest is hidden at the start");
  }
  if (!sim.chestShown) fail("solve: the chest never appears");
  else {
    const seen = sight(sim.w, adv.chest!.pos);
    (seen ? say : fail)(`solve: chest at ${adv.chest!.pos} ${seen ? "seen from " + seen.dist.toFixed(1) : "cannot be seen"}`);
  }
  for (const p of sim.problems) fail("solve: " + p);

  for (const sc of level.wrong) {
    const s = new Sim(level);
    s.settle();
    for (const st of sc.steps) run(s, st);
    const missing = sc.fires.filter((r) => !s.fired.includes(r));
    const loud = (sc.quiet ?? []).filter((r) => s.fired.includes(r));
    const extra = s.fired.filter((r) => !sc.fires.includes(r));
    const chest = s.found();
    const ok = !missing.length && !loud.length && !extra.length && chest === !!sc.wins;
    (ok ? say : fail)(`wrong: ${sc.name} -> fired [${s.fired}]${missing.length ? " missing " + missing : ""}${loud.length ? " should stay quiet " + loud : ""}${extra.length ? " unexpected " + extra : ""}${chest && !sc.wins ? " CHEST SHOWN" : ""}${!chest && sc.wins ? " chest never shown" : ""}${chest && sc.wins ? " (wins)" : ""}`);
    for (const p of s.problems) fail(`wrong ${sc.name}: ${p}`);
  }
  return { ok: errors.length === 0, lines };
}

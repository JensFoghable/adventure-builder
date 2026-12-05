import { GROUNDS, PRESETS, World, newAdventure, Adventure, Vec3, MobPlacement, CellTest, Action, AIR } from "../world";
import { parseState, formatState } from "../state";

export const mc = (n: string) => "minecraft:" + n;
export { AIR };
export const CAVE = "minecraft:cave_air";

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash3(x: number, y: number, z: number, s: number): number {
  let h = Math.imul(x * 374761393 + y * 1442695041 + z * 668265263 + s * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const H0 = -6;
export const H1 = 5;
export const LO = -10;
export const HI = 9;

export const ring = (x: number, z: number) => Math.min(x - H0, H1 - x, z - H0, H1 - z);
export const inHole = (x: number, z: number) => x >= H0 && x <= H1 && z >= H0 && z <= H1;

export interface Step {
  act: "pull" | "break" | "cart" | "place" | "kill";
  block?: string;
  pos: Vec3;
  note: string;
  fires?: string[];
  stays?: boolean;
}

export interface Scenario {
  name: string;
  steps: Step[];
  fires: string[];
  quiet?: string[];
  wins?: boolean;
}

export interface Level {
  adventure: Adventure;
  world: World;
  solve: Step[];
  wrong: Scenario[];
  allow?: Record<string, number>;
  hidden?: { pos: Vec3; note: string }[];
  reach?: { pos: Vec3; note: string }[];
}

export type RailKind = "rail" | "powered_rail" | "detector_rail";

const SIDES: [string, number, number][] = [["north", 0, -1], ["south", 0, 1], ["west", -1, 0], ["east", 1, 0]];

export function railShape(at: (x: number, z: number) => boolean, x: number, z: number, kind: RailKind): string {
  const has = Object.fromEntries(SIDES.map(([n, dx, dz]) => [n, at(x + dx, z + dz)])) as Record<string, boolean>;
  const count = SIDES.filter(([n]) => has[n]).length;
  const ns = has.north || has.south, ew = has.east || has.west;
  if (kind !== "rail" || count <= 1) return ew && !ns ? "east_west" : "north_south";
  if (count === 2) {
    if (ns && !ew) return "north_south";
    if (ew && !ns) return "east_west";
    return `${has.north ? "north" : "south"}_${has.east ? "east" : "west"}`;
  }
  for (const [a, b] of [["south", "east"], ["south", "west"], ["north", "east"], ["north", "west"]]) if (has[a] && has[b]) return `${a}_${b}`;
  return "north_south";
}

export function layTrack(set: (x: number, y: number, z: number, s: string) => void, y: number, cells: [number, number, RailKind][]) {
  const key = (x: number, z: number) => `${x},${z}`;
  const all = new Map(cells.map(([x, z, k]) => [key(x, z), k]));
  const at = (x: number, z: number) => all.has(key(x, z));
  for (const [x, z, kind] of cells) {
    const shape = railShape(at, x, z, kind);
    const extra = kind === "rail" ? "" : ",powered=false";
    set(x, y, z, mc(`${kind}[shape=${shape}${extra}]`));
  }
}

export function hugeLevel(name: string, groundId: string, depth = 14) {
  const preset = PRESETS.find((p) => p.id === "huge")!;
  const ground = GROUNDS.find((g) => g.id === groundId)!;
  const { adventure } = newAdventure(name, "Jensfoghable", "LEGENDARY", preset, depth, ground);
  adventure.plate.height = 16;
  const w = new World(adventure.plate);
  w.fillGround(ground);
  adventure.meta.license = "CC-BY-SA-4.0";
  const set = (x: number, y: number, z: number, s: string) => w.set(x, y, z, s);
  const get = (x: number, y: number, z: number) => w.get(x, y, z);
  const fill = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: string | ((x: number, y: number, z: number) => string | null)) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
          const v = typeof s === "string" ? s : s(x, y, z);
          if (v !== null) w.set(x, y, z, v);
        }
  };
  return { adventure, w, set, get, fill };
}

export const mob = (id: string, x: number, y: number, z: number, yaw = 0): MobPlacement => ({ id: mc(id), pos: [x, y, z], yaw });
export const on = (p: Vec3): CellTest => ({ pos: p, is: mc("lever[powered=true]") });
export const off = (p: Vec3): CellTest => ({ pos: p, is: mc("lever[powered=false]") });
export const gone = (p: Vec3): CellTest => ({ pos: p, is: AIR });
export const holds = (p: Vec3, s: string): CellTest => ({ pos: p, is: s });
export const sound = (id: string, pos: Vec3, volume?: number): Action => ({ sound: { sound: mc(id), pos, ...(volume ? { volume } : {}) } });
export const summon = (id: string, pos: Vec3): Action => ({ summon: { entity: mc(id), pos } });
export const blocks = (cells: [Vec3, string][]): Action => ({ setBlocks: { cells: cells.map(([pos, block]) => ({ pos, block })) } });

const FLIP: Record<string, string> = { east: "west", west: "east" };

export function mirrorX(state: string): string {
  const s = parseState(state);
  const props = { ...s.props };
  if (props.facing && FLIP[props.facing]) props.facing = FLIP[props.facing];
  if ("east" in s.props || "west" in s.props) {
    props.east = s.props.west ?? "false";
    props.west = s.props.east ?? "false";
  }
  return formatState(s.name, props);
}

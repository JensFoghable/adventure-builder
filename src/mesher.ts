import * as THREE from "three";
import { info } from "./blocks";
import { parseState, shortName } from "./state";
import { Atlas } from "./textures";
import { AIR, DECK, World } from "./world";

export type Box = [number, number, number, number, number, number];

const FACES = [
  { dir: [1, 0, 0], name: "east", corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], name: "west", corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 1, 0], name: "top", corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], name: "bottom", corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], name: "south", corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], name: "north", corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
] as const;

const P = 1 / 16;

function wallBox(facing: string, t: number, y0 = 0, y1 = 1): Box {
  switch (facing) {
    case "north": return [0, y0, 1 - t, 1, y1, 1];
    case "south": return [0, y0, 0, 1, y1, t];
    case "east": return [0, y0, 0, t, y1, 1];
    default: return [1 - t, y0, 0, 1, y1, 1];
  }
}

const turn: Record<string, string> = { north: "east", east: "south", south: "west", west: "north" };
const turnBack: Record<string, string> = { north: "west", west: "south", south: "east", east: "north" };

export function boxesOf(state: string, world?: World, x = 0, y = 0, z = 0): Box[] {
  const b = info(state);
  if (!b) return [[0, 0, 0, 1, 1, 1]];
  const p = parseState(state).props;
  const n = shortName(state);
  switch (b.shape) {
    case "cube": return [[0, 0, 0, 1, 1, 1]];
    case "cactus": return [[P, 0, P, 1 - P, 1, 1 - P]];
    case "slab": return p.type === "double" ? [[0, 0, 0, 1, 1, 1]] : p.type === "top" ? [[0, 0.5, 0, 1, 1, 1]] : [[0, 0, 0, 1, 0.5, 1]];
    case "stairs": {
      const top = p.half === "top";
      const base: Box = top ? [0, 0.5, 0, 1, 1, 1] : [0, 0, 0, 1, 0.5, 1];
      const y0 = top ? 0 : 0.5, y1 = top ? 0.5 : 1;
      const step: Box = p.facing === "north" ? [0, y0, 0, 1, y1, 0.5] : p.facing === "south" ? [0, y0, 0.5, 1, y1, 1] : p.facing === "east" ? [0.5, y0, 0, 1, y1, 1] : [0, y0, 0, 0.5, y1, 1];
      return [base, step];
    }
    case "post":
    case "pane": {
      const isWall = n.endsWith("_wall");
      const r = b.shape === "pane" ? P : isWall ? 4 * P : 2 * P;
      const arm = b.shape === "pane" ? P : isWall ? 3 * P : P;
      const out: Box[] = [[0.5 - r, 0, 0.5 - r, 0.5 + r, 1, 0.5 + r]];
      const ay0 = b.shape === "pane" ? 0 : isWall ? 0 : 6 * P, ay1 = b.shape === "pane" ? 1 : isWall ? 14 * P : 15 * P;
      if (world) {
        const joins = (dx: number, dz: number) => {
          const s = world.get(x + dx, y, z + dz);
          if (s === AIR || s === DECK) return false;
          const o = info(s);
          return !!o && (o.opaque || o.shape === b.shape || o.shape === "gate" || (b.shape === "pane" && o.shape === "pane"));
        };
        if (joins(0, -1)) out.push([0.5 - arm, ay0, 0, 0.5 + arm, ay1, 0.5]);
        if (joins(0, 1)) out.push([0.5 - arm, ay0, 0.5, 0.5 + arm, ay1, 1]);
        if (joins(-1, 0)) out.push([0, ay0, 0.5 - arm, 0.5, ay1, 0.5 + arm]);
        if (joins(1, 0)) out.push([0.5, ay0, 0.5 - arm, 1, ay1, 0.5 + arm]);
      }
      return out;
    }
    case "gate": {
      const ns = p.facing === "north" || p.facing === "south";
      if (p.open === "true") return ns ? [[0, 5 * P, 7 * P, 2 * P, 1, 9 * P], [14 * P, 5 * P, 7 * P, 1, 1, 9 * P]] : [[7 * P, 5 * P, 0, 9 * P, 1, 2 * P], [7 * P, 5 * P, 14 * P, 9 * P, 1, 1]];
      return ns ? [[0, 5 * P, 7 * P, 1, 1, 9 * P]] : [[7 * P, 5 * P, 0, 9 * P, 1, 1]];
    }
    case "door": {
      const f = p.facing ?? "north";
      const side = p.open === "true" ? (p.hinge === "right" ? turnBack[f] : turn[f]) : f;
      return [wallBox(side, 3 * P)];
    }
    case "trapdoor": {
      if (p.open === "true") return [wallBox(p.facing ?? "north", 3 * P)];
      return p.half === "top" ? [[0, 13 * P, 0, 1, 1, 1]] : [[0, 0, 0, 1, 3 * P, 1]];
    }
    case "flat":
      if (n.endsWith("_pressure_plate")) return [[P, 0, P, 1 - P, p.powered === "true" ? P / 2 : P, 1 - P]];
      if (n === "repeater") return [[0, 0, 0, 1, 2 * P, 1]];
      return [[0, 0, 0, 1, P, 1]];
    case "snow": return [[0, 0, 0, 1, Math.max(1, Number(p.layers ?? 1)) * 2 * P, 1]];
    case "torch": {
      if (n.includes("wall_torch")) {
        const f = p.facing ?? "north";
        const o = { north: [0, 0.3], south: [0, -0.3], east: [-0.3, 0], west: [0.3, 0] }[f] ?? [0, 0];
        return [[7 * P + o[0], 3 * P, 7 * P + o[1], 9 * P + o[0], 13 * P, 9 * P + o[1]]];
      }
      return [[7 * P, 0, 7 * P, 9 * P, 10 * P, 9 * P]];
    }
    case "small": {
      const lever = n === "lever";
      const pressed = !lever && p.powered === "true";
      const d = lever ? 3 * P : pressed ? P : 2 * P;
      const w0 = lever ? 4 * P : 5 * P, w1 = 1 - w0, h0 = lever ? 5 * P : 6 * P, h1 = 1 - h0;
      const face = p.face ?? "wall";
      if (n === "tripwire_hook") return [wallBox(p.facing === "north" ? "north" : p.facing ?? "north", 2 * P, 4 * P, 12 * P)];
      const out: Box[] = [];
      if (face === "floor") out.push([w0, 0, h0, w1, d, h1]);
      else if (face === "ceiling") out.push([w0, 1 - d, h0, w1, 1, h1]);
      else out.push(wallBox(p.facing ?? "north", d, h0, h1));
      if (lever) {
        const on = p.powered === "true";
        if (face === "floor") out.push(on ? [7 * P, d, 9 * P, 9 * P, 10 * P, 11 * P] : [7 * P, d, 5 * P, 9 * P, 10 * P, 7 * P]);
        else if (face === "ceiling") out.push(on ? [7 * P, 6 * P, 9 * P, 9 * P, 1 - d, 11 * P] : [7 * P, 6 * P, 5 * P, 9 * P, 1 - d, 7 * P]);
      }
      return out;
    }
    case "wall":
      if (n === "ladder") return [wallBox(p.facing ?? "north", P)];
      return [p.south === "true" ? [0, 0, 1 - P, 1, 1, 1] : p.east === "true" ? [1 - P, 0, 0, 1, 1, 1] : p.west === "true" ? [0, 0, 0, P, 1, 1] : [0, 0, 0, 1, 1, P]];
    case "pot": return [[5 * P, 0, 5 * P, 11 * P, 6 * P, 11 * P]];
    case "liquid": return [[0, 0, 0, 1, 14 * P, 1]];
    case "cross": return [];
  }
  return [[0, 0, 0, 1, 1, 1]];
}

export function collisionBoxes(state: string, world?: World, x = 0, y = 0, z = 0): Box[] {
  const b = info(state);
  if (state === DECK) return [[0, 0, 0, 1, 1, 1]];
  if (!b || !b.solid) return [];
  const p = parseState(state).props;
  if ((b.shape === "door" || b.shape === "gate") && p.open === "true") return [];
  if (b.shape === "post" || b.shape === "pane") {
    const boxes = boxesOf(state, world, x, y, z);
    return boxes.map(([a, , c, d, , f]) => [a, 0, c, d, 1.5, f] as Box);
  }
  return boxesOf(state, world, x, y, z);
}

function texFor(state: string, face: string): [string, string] {
  const n = shortName(state);
  const p = parseState(state).props;
  if (n === "redstone_lamp") return [n, p.lit === "true" ? "lit" : "side"];
  if (n === "redstone_wire") return [n, Number(p.power ?? 0) > 0 ? "lit" : "side"];
  if (n === "redstone_ore") return [n, "side"];
  if (/_log$/.test(n) || n.startsWith("stripped_")) {
    const axis = p.axis ?? "y";
    const end = (axis === "y" && (face === "top" || face === "bottom")) || (axis === "x" && (face === "east" || face === "west")) || (axis === "z" && (face === "north" || face === "south"));
    return [n, end ? "top" : "side"];
  }
  if (n === "grass_block") return [face === "bottom" ? "dirt" : n, face === "top" ? "top" : face === "bottom" ? "side" : "side"];
  if (n.endsWith("_door")) return [n, p.half === "upper" ? "upper" : "side"];
  if (/^(cactus|dirt_path|bone_block|hay_block|melon|pumpkin|bookshelf|sandstone|red_sandstone|chiseled_sandstone|cut_sandstone|smooth_sandstone|brown_mushroom_block|red_mushroom_block)$/.test(n)) return [n, face === "top" || face === "bottom" ? "top" : "side"];
  const slabBase = n.replace(/_slab$|_stairs$|_wall$/, "");
  if (slabBase !== n) {
    const map: Record<string, string> = { stone_brick: "stone_bricks", mossy_stone_brick: "mossy_stone_bricks", brick: "bricks", mossy_cobblestone: "mossy_cobblestone", cobblestone: "cobblestone", smooth_stone: "stone", stone: "stone", sandstone: "sandstone", cut_sandstone: "cut_sandstone", red_sandstone: "red_sandstone", smooth_sandstone: "smooth_sandstone", smooth_red_sandstone: "smooth_red_sandstone", polished_andesite: "polished_andesite", polished_diorite: "polished_diorite", polished_granite: "polished_granite", prismarine_brick: "prismarine_bricks", cut_red_sandstone: "cut_red_sandstone" };
    const wood = ["oak", "spruce", "birch", "jungle", "dark_oak", "acacia"].find((w) => slabBase === w);
    return [wood ? `${wood}_planks` : map[slabBase] ?? slabBase, face === "top" || face === "bottom" ? "top" : "side"];
  }
  if (n.startsWith("potted_") || n === "flower_pot") return ["flower_pot", "side"];
  if (n.endsWith("_fence") || n.endsWith("_fence_gate")) return [n.replace(/_fence(_gate)?$/, "_planks"), "side"];
  return [n, "side"];
}

const CROSS_PLANT = (state: string) => {
  const n = shortName(state);
  return n.startsWith("potted_") ? n.replace("potted_", "") : n;
};

export interface MeshParts {
  solid: THREE.BufferGeometry;
  water: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
}

function glows(state: string): boolean {
  const n = shortName(state);
  if (n === "torch" || n === "wall_torch" || n === "glowstone" || n === "lava") return true;
  const lit = parseState(state).props.lit;
  if (n === "redstone_torch" || n === "redstone_wall_torch") return lit !== "false";
  return n === "redstone_lamp" && lit === "true";
}

class Builder {
  pos: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  nrm: number[] = [];
  idx: number[] = [];
  quad(v: number[][], uv: [number, number, number, number], light: number | readonly number[], bounds?: [number, number, number, number], normal: readonly number[] = UP) {
    const base = this.pos.length / 3;
    for (const p of v) this.pos.push(p[0], p[1], p[2]);
    const [u0, v0, u1, v1] = uv;
    const [a, b, c, d] = bounds ?? [0, 0, 1, 1];
    const du = u1 - u0, dv = v1 - v0;
    this.uv.push(u0 + du * a, v0 + dv * b, u0 + du * c, v0 + dv * b, u0 + du * c, v0 + dv * d, u0 + du * a, v0 + dv * d);
    const l = typeof light === "number" ? [light, light, light, light] : light;
    for (let i = 0; i < 4; i++) {
      this.col.push(l[i], l[i], l[i]);
      this.nrm.push(normal[0], normal[1], normal[2]);
    }
    if (l[0] + l[2] > l[1] + l[3]) this.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const UP = [0, 1, 0] as const;
const AO = [0.28, 0.48, 0.7, 1];
const UNIT = (b: Box) => b[0] === 0 && b[1] === 0 && b[2] === 0 && b[3] === 1 && b[4] === 1 && b[5] === 1;

export function buildMesh(world: World, atlas: Atlas, cutY: number | null, extra?: (x: number, y: number, z: number) => string | undefined): MeshParts {
  const solid = new Builder();
  const water = new Builder();
  const glow = new Builder();
  const read = (x: number, y: number, z: number) => {
    if (cutY !== null && y > cutY) return AIR;
    return extra?.(x, y, z) ?? world.get(x, y, z);
  };
  const occludes = (x: number, y: number, z: number) => {
    const s = read(x, y, z);
    return s !== AIR && s !== DECK && !!info(s)?.opaque ? 1 : 0;
  };
  const ao = (x: number, y: number, z: number, dir: readonly number[], corner: readonly number[]) => {
    const [a, b] = [0, 1, 2].filter((i) => dir[i] === 0);
    const n = [x + dir[0], y + dir[1], z + dir[2]];
    const s1 = [...n], s2 = [...n];
    s1[a] += corner[a] ? 1 : -1;
    s2[b] += corner[b] ? 1 : -1;
    const c = [...s1];
    c[b] += corner[b] ? 1 : -1;
    const o1 = occludes(s1[0], s1[1], s1[2]), o2 = occludes(s2[0], s2[1], s2[2]);
    return AO[o1 && o2 ? 0 : 3 - (o1 + o2 + occludes(c[0], c[1], c[2]))];
  };
  world.forEach((x, y, z) => {
    const state = read(x, y, z);
    if (state === AIR || state === DECK) return;
    const b = info(state);
    if (b?.shape === "cross" || b?.shape === "pot") {
      const plant = CROSS_PLANT(state);
      if (b.shape === "pot") {
        for (const [x0, y0, z0, x1, y1, z1] of boxesOf(state)) emitBox(solid, atlas, ["flower_pot", "side"], x, y, z, [x0, y0, z0, x1, y1, z1], () => false);
        if (plant === "flower_pot") return;
      }
      const uv = atlas.uv(plant, "side");
      const s = b.shape === "pot" ? 0.25 : 0;
      const yb = b.shape === "pot" ? 6 * P : 0;
      const top = b.shape === "pot" ? 1 : 1;
      solid.quad([[x + s, y + yb, z + s], [x + 1 - s, y + yb, z + 1 - s], [x + 1 - s, y + top, z + 1 - s], [x + s, y + top, z + s]], uv, 1);
      solid.quad([[x + 1 - s, y + yb, z + 1 - s], [x + s, y + yb, z + s], [x + s, y + top, z + s], [x + 1 - s, y + top, z + 1 - s]], uv, 1);
      solid.quad([[x + s, y + yb, z + 1 - s], [x + 1 - s, y + yb, z + s], [x + 1 - s, y + top, z + s], [x + s, y + top, z + 1 - s]], uv, 1);
      solid.quad([[x + 1 - s, y + yb, z + s], [x + s, y + yb, z + 1 - s], [x + s, y + top, z + 1 - s], [x + 1 - s, y + top, z + s]], uv, 1);
      return;
    }
    const target = glows(state) ? glow : b?.shape === "liquid" ? water : solid;
    const full = !!b && b.opaque;
    for (const box of boxesOf(state, world, x, y, z)) {
      emitBox(target, atlas, null, x, y, z, box, (dx, dy, dz, faceName) => {
        const isFullFace = (faceName === "east" && box[3] === 1) || (faceName === "west" && box[0] === 0) || (faceName === "top" && box[4] === 1) || (faceName === "bottom" && box[1] === 0) || (faceName === "south" && box[5] === 1) || (faceName === "north" && box[2] === 0);
        if (!isFullFace) return false;
        const o = read(x + dx, y + dy, z + dz);
        if (o === DECK) return false;
        const oi = info(o);
        if (!oi) return false;
        if (oi.opaque) return true;
        if (b?.shape === "liquid" && oi.shape === "liquid") return true;
        if (!full && oi.name === b?.name && b?.shape === "cube") return true;
        return false;
      }, state, target === solid && UNIT(box) ? ao : undefined);
    }
  });
  return { solid: solid.geometry(), water: water.geometry(), glow: glow.geometry() };
}

function emitBox(out: Builder, atlas: Atlas, fixed: [string, string] | null, x: number, y: number, z: number, box: Box, hidden: (dx: number, dy: number, dz: number, face: string) => boolean, state?: string, ao?: (x: number, y: number, z: number, dir: readonly number[], corner: readonly number[]) => number) {
  const [x0, y0, z0, x1, y1, z1] = box;
  for (const f of FACES) {
    if (hidden(f.dir[0], f.dir[1], f.dir[2], f.name)) continue;
    const [name, variant] = fixed ?? texFor(state!, f.name);
    const uv = atlas.uv(name, variant === "side" && (f.name === "top" || f.name === "bottom") && !fixed ? "side" : variant);
    const pts = f.corners.map(([cx, cy, cz]) => [x + (cx ? x1 : x0), y + (cy ? y1 : y0), z + (cz ? z1 : z0)]);
    let bounds: [number, number, number, number];
    if (f.name === "top" || f.name === "bottom") bounds = [x0, 1 - z1, x1, 1 - z0];
    else if (f.name === "east" || f.name === "west") bounds = [z0, y0, z1, y1];
    else bounds = [x0, y0, x1, y1];
    out.quad(pts, uv, ao ? f.corners.map((c) => ao(x, y, z, f.dir, c)) : 1, bounds, f.dir);
  }
}

export function deckGeometry(world: World): THREE.BufferGeometry {
  const b = new Builder();
  for (let z = world.minZ; z < world.minZ + world.D; z++)
    for (let x = world.minX; x < world.minX + world.W; x++) {
      if (world.inOpening(x, z)) continue;
      b.quad([[x, 1, z + 1], [x + 1, 1, z + 1], [x + 1, 1, z], [x, 1, z]], [0, 0, 1, 1], 1);
    }
  return b.geometry();
}

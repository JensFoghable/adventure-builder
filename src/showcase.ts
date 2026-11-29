import { GROUNDS, PRESETS, World, newAdventure, Adventure, Vec3, MobPlacement } from "./world";

const AIR = "minecraft:air";
const mc = (n: string) => "minecraft:" + n;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, z: number, s: number): number {
  let h = Math.imul(x * 374761393 + z * 668265263 + s * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(x: number, z: number, s: number, scale: number): number {
  const fx = x / scale, fz = z / scale;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
  const a = hash2(x0, z0, s), b = hash2(x0 + 1, z0, s), c = hash2(x0, z0 + 1, s), d = hash2(x0 + 1, z0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const EMBERDEEP = {
  leverWest: [-6, -6, -2] as Vec3,
  leverEast: [5, -6, -2] as Vec3,
  seals: [[-5, -12, -4], [4, -12, -4], [-5, -12, 1]] as Vec3[],
  vaultLever: [0, -17, -3] as Vec3,
  chest: [0, -17, 0] as Vec3,
};

export function emberdeepKeep(): { adventure: Adventure; world: World } {
  const plate = PRESETS.find((p) => p.id === "large")!;
  const { adventure, world } = newAdventure("Emberdeep Keep", "Jensfoghable", "EPIC", plate, 20, GROUNDS[0]);
  adventure.plate.height = 20;
  const w = new World(adventure.plate);
  w.fillGround(GROUNDS[0]);
  const r = rng(20261129);
  const set = (x: number, y: number, z: number, s: string) => w.set(x, y, z, s);
  const get = (x: number, y: number, z: number) => w.get(x, y, z);
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: string | (() => string)) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) set(x, y, z, typeof s === "string" ? s : s());
  };
  const pick = <T,>(items: [T, number][]): T => {
    let t = r() * items.reduce((s, [, wgt]) => s + wgt, 0);
    for (const [v, wgt] of items) if ((t -= wgt) <= 0) return v;
    return items[0][0];
  };
  const brick = () => pick([[mc("stone_bricks"), 6], [mc("mossy_stone_bricks"), 2], [mc("cracked_stone_bricks"), 2]]);
  const cobble = () => pick([[mc("cobblestone"), 3], [mc("mossy_cobblestone"), 2]]);
  const leaves = (kind: string) => mc(`${kind}_leaves[persistent=true]`);
  const isStone = (s: string) => s === mc("stone");
  const carved = new Set<string>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;

  // Stone texture and ores, before anything is carved.
  for (let x = -8; x <= 7; x++)
    for (let z = -8; z <= 7; z++)
      for (let y = -19; y <= -4; y++) {
        if (!isStone(get(x, y, z))) continue;
        const n = smooth(x + y * 3, z - y * 2, 7, 3.5);
        if (n > 0.8) set(x, y, z, mc("andesite"));
        else if (n < 0.12) set(x, y, z, mc("diorite"));
        else if (smooth(x - y * 2, z + y, 11, 3) > 0.84) set(x, y, z, mc("granite"));
        const o = r();
        if (o < 0.022) set(x, y, z, mc("coal_ore"));
        else if (o < 0.034) set(x, y, z, mc("iron_ore"));
        else if (o < 0.039 && y < -9) set(x, y, z, mc("gold_ore"));
        else if (o < 0.045 && y < -11) set(x, y, z, mc("redstone_ore"));
        else if (o < 0.049 && y < -8) set(x, y, z, mc("lapis_ore"));
      }
  for (const [x, y, z] of [[-7, -18, -7], [6, -18, 6], [-7, -17, 6]]) set(x, y, z, mc("diamond_ore"));

  // Fossil in the rock under the north-west deck.
  for (const [x, y, z] of [[-8, -6, -6], [-8, -6, -5], [-8, -6, -4], [-8, -7, -5], [-8, -5, -5], [-8, -6, -3], [-8, -7, -3], [-8, -5, -3]]) set(x, y, z, mc("bone_block[axis=z]"));

  // ---------- The cavern (y -10 .. -15) ----------
  const cavFloor = new Map<string, number>();
  for (let x = -7; x <= 6; x++)
    for (let z = -7; z <= 3; z++) {
      const dx = (x + 0.5) / 7.2, dz = (z + 2) / 5.6;
      const edge = Math.sqrt(dx * dx + dz * dz) + (smooth(x, z, 3, 2.5) - 0.5) * 0.35;
      if (edge > 1) continue;
      const inVaultRoof = x >= -4 && x <= 3 && z >= -4 && z <= 3;
      const floor = inVaultRoof ? -15 : -15 + Math.round(smooth(x, z, 5, 3) * 1.4);
      const roof = -10 - Math.round(Math.max(0, edge - 0.55) * 4 + smooth(x, z, 9, 2) * 1.2);
      cavFloor.set(`${x},${z}`, floor);
      for (let y = floor + 1; y <= roof; y++) { set(x, y, z, AIR); carved.add(k(x, y, z)); }
    }
  const floorAt = (x: number, z: number) => cavFloor.get(`${x},${z}`);

  // The dais over the vault, which is also the vault's ceiling.
  for (let x = -4; x <= 3; x++)
    for (let z = -4; z <= 3; z++) {
      if (floorAt(x, z) === undefined) continue;
      const ring = x === -4 || x === 3 || z === -4 || z === 3;
      const corner = (x === -4 || x === 3) && (z === -4 || z === 3);
      set(x, -15, z, corner ? mc("chiseled_stone_bricks") : ring ? mc("polished_andesite") : (x + z) % 2 === 0 ? mc("stone_bricks") : mc("polished_andesite"));
    }
  for (const [x, z] of [[-1, 1], [0, 1], [-1, 2], [0, 2]]) set(x, -15, z, mc("cracked_stone_bricks"));
  for (const [x, z] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) {
    if (floorAt(x, z) === undefined) continue;
    set(x, -14, z, mc("stone_brick_wall"));
    set(x, -13, z, mc("torch"));
  }

  // Lava channel along the east side, sunk into the floor so it cannot run.
  for (let z = -6; z <= 3; z++)
    for (const x of [5, 6]) {
      const f = floorAt(x, z);
      if (f === undefined) continue;
      const ok = [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].every(([nx, nz]) => floorAt(nx, nz) === f || floorAt(nx, nz) === undefined || (nx >= 5 && nx <= 6));
      if (!ok) continue;
      set(x, f, z, mc("lava"));
      set(x, f - 1, z, mc("stone"));
    }
  // Make every lava cell's neighbours at the same height solid.
  for (let x = -7; x <= 7; x++)
    for (let z = -8; z <= 7; z++)
      for (let y = -16; y <= -13; y++) {
        if (get(x, y, z) !== mc("lava")) continue;
        for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
          const s = get(nx, y, nz);
          if (s === AIR) set(nx, y, nz, mc("polished_andesite"));
        }
        if (get(x, y - 1, z) === AIR) set(x, y - 1, z, mc("stone"));
      }

  // Ceiling glow and hanging details.
  for (let x = -7; x <= 6; x++)
    for (let z = -7; z <= 3; z++) {
      if (floorAt(x, z) === undefined) continue;
      let top = -10;
      while (top > -16 && get(x, top, z) !== AIR) top--;
      if (get(x, top + 1, z) === AIR) continue;
      const h = hash2(x, z, 77);
      if (h < 0.11) set(x, top + 1, z, mc("glowstone"));
      else if (h < 0.12 && top - 1 > (floorAt(x, z) ?? -15) + 2) set(x, top, z, mc("cobweb"));
    }
  // Floor scatter.
  for (let x = -7; x <= 6; x++)
    for (let z = -7; z <= 3; z++) {
      const f = floorAt(x, z);
      if (f === undefined || (x >= -4 && x <= 3 && z >= -4 && z <= 3)) continue;
      if (get(x, f + 1, z) !== AIR || get(x, f, z) === mc("lava")) continue;
      const t = smooth(x, z, 17, 2.2);
      set(x, f, z, t > 0.72 ? mc("mossy_cobblestone") : t > 0.6 ? mc("cobblestone") : t < 0.18 ? mc("coarse_dirt") : t < 0.3 ? mc("andesite") : mc("stone"));
      const h = hash2(x, z, 31);
      const keep = (x === -6 && z === -2) || (x === 1 && z === -6) || x <= -5 && z >= 1;
      if (h < 0.16 && !keep) {
        const tall = 1 + Math.floor(hash2(x, z, 32) * 3);
        set(x, f + 1, z, mc("andesite"));
        for (let y = f + 2; y <= f + tall; y++) if (get(x, y, z) === AIR) set(x, y, z, mc("cobblestone_wall"));
      }
    }
  // Stalactites.
  for (let x = -7; x <= 6; x++)
    for (let z = -7; z <= 3; z++) {
      const f = floorAt(x, z);
      if (f === undefined || hash2(x, z, 61) > 0.1) continue;
      let top = -10;
      while (top > f && get(x, top, z) !== AIR) top--;
      if (top - 1 > f + 2 && get(x, top, z) === AIR) set(x, top, z, mc("cobblestone_wall"));
      if (top - 2 > f + 2 && hash2(x, z, 62) < 0.4) set(x, top - 1, z, mc("cobblestone_wall"));
    }

  // The three rune seals.
  for (const [sx, , sz] of EMBERDEEP.seals) {
    const f = floorAt(sx, sz)!;
    set(sx, f, sz, mc("chiseled_stone_bricks"));
    set(sx, f + 1, sz, mc("polished_andesite"));
    set(sx, f + 2, sz, mc("magenta_glazed_terracotta"));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nf = floorAt(sx + dx, sz + dz);
      if (nf !== undefined && get(sx + dx, nf + 1, sz + dz) === AIR && hash2(sx + dx, sz + dz, 5) < 0.5) set(sx + dx, nf + 1, sz + dz, mc("redstone_torch"));
    }
  }

  // An old forge in the north-west of the cavern: a brick hearth with lava behind bars.
  {
    const fx = -3, fz = -6;
    const f = floorAt(fx, fz) ?? -14;
    box(fx - 1, f, fz - 1, fx + 1, f + 3, fz + 1, mc("bricks"));
    set(fx, f + 1, fz, mc("lava"));
    set(fx, f + 2, fz, mc("bricks"));
    set(fx, f + 1, fz + 1, mc("glass"));
    set(fx, f + 4, fz, mc("cobblestone_wall"));
    for (let y = f + 5; y <= -10; y++) set(fx, y, fz, mc("cobblestone_wall"));
    const cf = floorAt(fx + 2, fz + 1);
    if (cf !== undefined) set(fx + 2, cf + 1, fz + 1, mc("cauldron"));
  }

  // ---------- The gatehouse (y -8 .. -4) ----------
  for (let x = -7; x <= 6; x++)
    for (let z = -7; z <= 3; z++) {
      const wall = x === -7 || x === 6 || z === -7 || z === 3;
      for (let y = -9; y <= -4; y++) {
        if (y === -9) { set(x, y, z, mc("stone")); continue; }
        if (y === -8) { set(x, y, z, wall ? brick() : (x + z) & 1 ? mc("polished_andesite") : mc("stone_bricks")); continue; }
        if (y === -4) { set(x, y, z, wall ? brick() : z % 3 === 0 ? mc("dark_oak_planks") : brick()); continue; }
        set(x, y, z, wall ? brick() : AIR);
      }
    }
  for (let z = -6; z <= 2; z++) for (const x of [-1, 0]) set(x, -7, z, mc("red_carpet"));
  for (const px of [-4, 3]) for (const pz of [-4, 0]) {
    box(px, -7, pz, px, -5, pz, mc("chiseled_stone_bricks"));
    set(px, -5, pz, mc("stone_bricks"));
    set(px, -6, pz + 1, mc("wall_torch[facing=south]"));
  }
  for (let x = -6; x <= 5; x++) if (x < -2 || x > 1) { set(x, -7, -6, mc("bookshelf")); if (r() < 0.6) set(x, -6, -6, mc("bookshelf")); }
  for (const [x, z] of [[-6, -6], [5, -6], [-6, 2], [5, 2], [-5, 2], [4, -6]]) set(x, -5, z, mc("cobweb"));
  for (const x of [-6, 5]) {
    const lx = x === -6 ? EMBERDEEP.leverWest : EMBERDEEP.leverEast;
    const wallX = x === -6 ? -7 : 6;
    set(wallX, -6, lx[2], mc("gold_block"));
    set(wallX, -5, lx[2], mc("chiseled_stone_bricks"));
    set(wallX, -7, lx[2], mc("chiseled_stone_bricks"));
    set(lx[0], lx[1], lx[2], mc(`lever[face=wall,facing=${x === -6 ? "east" : "west"},powered=false]`));
    set(lx[0], -5, lx[2] - 1, mc(`wall_torch[facing=${x === -6 ? "east" : "west"}]`));
    set(lx[0], -5, lx[2] + 1, mc(`wall_torch[facing=${x === -6 ? "east" : "west"}]`));
  }
  for (const [x, z] of [[5, -4], [-6, 0]]) { set(x, -7, z, mc("oak_fence")); set(x, -6, z, mc("oak_fence")); }
  set(-5, -7, 1, mc("hay_block[axis=y]"));
  // The portcullis in the south wall.
  for (const x of [-1, 0]) for (let y = -7; y <= -5; y++) set(x, y, 3, mc("iron_bars"));
  set(-2, -6, 2, mc("wall_torch[facing=north]"));
  set(1, -6, 2, mc("wall_torch[facing=north]"));

  // ---------- Stairs from the portcullis down to the cavern ----------
  for (let step = 0; step <= 6; step++) {
    const x = -step;
    const f = -8 - Math.max(0, step - 1);
    for (const z of [4, 5]) {
      set(x, f, z, mc("stone_bricks"));
      for (let y = f + 1; y <= f + 3; y++) if (!carved.has(k(x, y, z))) set(x, y, z, AIR);
      set(x, f + 4, z, brick());
      for (let y = f - 1; y >= f - 2; y--) if (get(x, y, z) === AIR && !carved.has(k(x, y, z))) set(x, y, z, mc("stone"));
    }
    for (let y = f; y <= f + 3; y++) {
      if (get(x, y, 6) === AIR || isStone(get(x, y, 6))) set(x, y, 6, brick());
      if (!carved.has(k(x, y, 3)) && x <= -2) set(x, y, 3, brick());
    }
    if (step % 2 === 1) set(x, f + 2, 5, mc("wall_torch[facing=north]"));
  }
  for (let z = 3; z >= -7; z--) {
    const f = -13;
    for (const x of [-6, -5]) {
      if (floorAt(x, z) !== undefined) continue;
      set(x, f, z, mc("stone_bricks"));
      for (let y = f + 1; y <= f + 3; y++) { set(x, y, z, AIR); carved.add(k(x, y, z)); }
    }
    if (floorAt(-6, z) !== undefined && floorAt(-5, z) !== undefined) break;
  }
  for (let x = -7; x <= -4; x++)
    for (let z = -1; z <= 3; z++) {
      const f = floorAt(x, z);
      if (f === undefined || EMBERDEEP.seals.some((p) => p[0] === x && p[2] === z)) continue;
      for (let y = f + 1; y <= -11; y++) if (!/torch/.test(get(x, y, z))) { set(x, y, z, AIR); carved.add(k(x, y, z)); }
    }

  // ---------- The vault (y -19 .. -15) ----------
  for (let x = -5; x <= 4; x++)
    for (let z = -5; z <= 4; z++)
      for (let y = -19; y <= -16; y++) {
        const shell = x === -5 || x === 4 || z === -5 || z === 4;
        const wall = x === -4 || x === 3 || z === -4 || z === 3;
        if (shell) set(x, y, z, mc("bedrock"));
        else if (y === -19) set(x, y, z, (x + z) & 1 ? mc("polished_andesite") : mc("chiseled_stone_bricks"));
        else if (wall) set(x, y, z, y === -17 ? mc("chiseled_stone_bricks") : mc("stone_bricks"));
        else set(x, y, z, AIR);
      }
  for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) set(x, -19, z, mc("gold_block"));
  for (let i = -3; i <= 2; i++) {
    for (const [x, z] of [[-4, i], [3, i], [i, 3]]) {
      set(x, -17, z, (i & 1) === 0 ? mc("gold_block") : mc("chiseled_stone_bricks"));
      if (!(x === -1 && z === 3)) set(x, -18, z, mc("bookshelf"));
    }
    set(i, -17, -4, (i & 1) === 0 ? mc("gold_block") : mc("chiseled_stone_bricks"));
  }
  for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) set(x, -16, z, mc("cobweb"));
  for (let z = -2; z <= -1; z++) set(0, -18, z, mc("red_carpet"));
  set(-1, -18, 1, mc("red_carpet")); set(0, -18, 1, mc("red_carpet"));
  set(0, -18, 0, mc("chiseled_stone_bricks"));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) set(x, -18, z, mc("polished_andesite_slab[type=bottom]"));
  for (let y = -18; y <= -16; y++) set(-1, y, 2, mc("ladder[facing=north]"));
  set(EMBERDEEP.vaultLever[0], EMBERDEEP.vaultLever[1], EMBERDEEP.vaultLever[2], mc("lever[face=wall,facing=south,powered=false]"));
  set(0, -17, -4, mc("gold_block"));
  set(-2, -17, -3, mc("redstone_wall_torch[facing=south,lit=true]"));
  set(2, -17, -3, mc("redstone_wall_torch[facing=south,lit=true]"));
  for (const [x, z] of [[-3, -1], [2, -1]]) set(x, -16, z, mc(`wall_torch[facing=${x < 0 ? "east" : "west"}]`));

  // ---------- The well shaft from the courtyard to the gatehouse ----------
  for (let y = -4; y <= 0; y++)
    for (let x = -2; x <= 1; x++)
      for (let z = -2; z <= 1; z++) {
        const inner = x >= -1 && x <= 0 && z >= -1 && z <= 0;
        if (inner) set(x, y, z, AIR);
        else if (y < 0) set(x, y, z, cobble());
      }
  for (let y = -7; y <= -5; y++) set(-1, y, -2, mc("stone_bricks"));
  for (let y = -7; y <= 0; y++) set(-1, y, -1, mc("ladder[facing=south]"));
  set(0, -7, 0, mc("hay_block[axis=y]"));

  // ---------- Surface: the courtyard and the well ----------
  for (let x = -4; x <= 3; x++)
    for (let z = -4; z <= 3; z++) {
      if (x >= -1 && x <= 0 && z >= -1 && z <= 0) continue;
      const ring = x >= -2 && x <= 1 && z >= -2 && z <= 1;
      if (ring) { set(x, 0, z, cobble()); continue; }
      const h = smooth(x, z, 13, 2);
      set(x, 0, z, h > 0.62 ? mc("dirt_path") : h < 0.25 ? mc("coarse_dirt") : mc("grass_block"));
    }
  for (let x = -2; x <= 1; x++)
    for (let z = -2; z <= 1; z++) {
      const inner = x >= -1 && x <= 0 && z >= -1 && z <= 0;
      if (inner) continue;
      const corner = (x === -2 || x === 1) && (z === -2 || z === 1);
      set(x, 1, z, corner ? mc("mossy_cobblestone") : mc("cobblestone_slab[type=bottom]"));
      if (corner) { set(x, 2, z, mc("spruce_fence")); set(x, 3, z, mc("spruce_fence")); }
    }
  for (let x = -2; x <= 1; x++)
    for (let z = -2; z <= 1; z++) {
      const facing = z === -2 ? "south" : z === 1 ? "north" : x === -2 ? "east" : x === 1 ? "west" : "";
      set(x, 4, z, facing ? mc(`spruce_stairs[facing=${facing},half=bottom]`) : mc("spruce_planks"));
    }
  set(-1, 5, -1, mc("spruce_slab[type=bottom]"));
  set(0, 5, 0, mc("spruce_slab[type=bottom]"));
  set(-1, 5, 0, mc("spruce_slab[type=bottom]"));
  set(0, 5, -1, mc("spruce_slab[type=bottom]"));
  set(0, 3, -1, mc("oak_fence"));

  // ---------- Surface: the ruined tower in the north-east ----------
  const TX0 = 3, TX1 = 7, TZ0 = -8, TZ1 = -4;
  const topAt = (x: number, z: number) => {
    const broken = x === TX0 || z === TZ1 ? 9 + Math.floor(hash2(x, z, 4) * 3) : 13;
    return broken;
  };
  for (let x = TX0; x <= TX1; x++)
    for (let z = TZ0; z <= TZ1; z++) {
      const cx = x === TX0 || x === TX1, cz = z === TZ0 || z === TZ1;
      if (cx && cz) continue;
      const wall = cx || cz || ((x === TX0 + 1 || x === TX1 - 1) && (z === TZ0 + 1 || z === TZ1 - 1) && false);
      if (!wall) continue;
      const top = topAt(x, z);
      for (let y = 1; y <= top; y++) set(x, y, z, y <= 2 ? cobble() : brick());
      if (top === 13 && (x + z) % 2 === 0) set(x, 14, z, mc("stone_brick_wall"));
    }
  for (let x = TX0 + 1; x <= TX1 - 1; x++)
    for (let z = TZ0 + 1; z <= TZ1 - 1; z++) {
      set(x, 5, z, mc("spruce_planks"));
      set(x, 10, z, mc("spruce_planks"));
    }
  set(TX0 + 1, 5, TZ0 + 1, AIR);
  for (let y = 1; y <= 10; y++) set(TX0 + 1, y, TZ0 + 1, mc("ladder[facing=south]"));
  set(5, 1, TZ1, AIR); set(5, 2, TZ1, AIR); set(5, 3, TZ1, mc("stone_brick_stairs[facing=north,half=top]"));
  for (const [x, y, z] of [[TX1, 4, -6], [TX1, 8, -6], [5, 7, TZ0], [5, 12, TZ0], [TX0, 3, -6]]) set(x, y, z, mc("iron_bars"));
  set(6, 11, -7, mc("spruce_fence"));
  for (let y = 11; y <= 15; y++) set(6, y, -7, mc("dark_oak_fence"));
  set(5, 15, -7, mc("red_wool")); set(5, 14, -7, mc("red_wool")); set(4, 15, -7, mc("red_wool"));
  set(5, 11, -6, mc("torch"));
  set(4, 6, -6, mc("hay_block[axis=y]"));
  // Vines down the tower's south and west faces.
  for (let x = TX0; x <= TX1; x++) {
    const z = TZ1 + 1;
    if (x === 5) continue;
    const len = 2 + Math.floor(hash2(x, z, 8) * 6);
    for (let y = 9; y > 9 - len && y >= 1; y--) if (get(x, y, TZ1) !== AIR && get(x, y, z) === AIR) set(x, y, z, mc("vine[north=true]"));
  }
  for (let z = TZ0; z <= TZ1; z++) {
    const x = TX0 - 1;
    const len = 1 + Math.floor(hash2(x, z, 9) * 5);
    for (let y = 8; y > 8 - len && y >= 1; y--) if (get(TX0, y, z) !== AIR && get(x, y, z) === AIR) set(x, y, z, mc("vine[east=true]"));
  }
  // Rubble from the broken top.
  for (const [x, z, s] of [[2, -5, "mossy_cobblestone"], [2, -6, "stone_brick_slab[type=bottom]"], [1, -7, "cracked_stone_bricks"], [2, -8, "cobblestone"], [3, -3, "stone_brick_slab[type=bottom]"]] as [number, number, string][]) {
    if (get(x, 1, z) === AIR) set(x, 1, z, mc(s));
  }

  // ---------- Surface: the broken curtain wall ----------
  for (let x = -8; x <= 2; x++) {
    const h = Math.max(0, Math.round(1 + smooth(x, 0, 21, 2.2) * 4 - (x > -1 ? 1 : 0)));
    for (let y = 1; y <= h; y++) set(x, y, -8, y === 1 ? cobble() : brick());
    if (h >= 4 && x % 2 === 0) set(x, h + 1, -8, mc("stone_brick_wall"));
  }
  for (let z = -3; z <= 7; z++) {
    const h = Math.max(0, Math.round(smooth(0, z, 23, 2) * 3.2));
    for (let y = 1; y <= h; y++) set(7, y, z, y === 1 ? cobble() : brick());
  }
  // A gate arch in the curtain wall.
  for (const x of [-5, -4]) for (let y = 1; y <= 3; y++) set(x, y, -8, AIR);
  set(-6, 4, -8, brick()); set(-3, 4, -8, brick());
  set(-5, 4, -8, mc("stone_brick_stairs[facing=east,half=top]")); set(-4, 4, -8, mc("stone_brick_stairs[facing=west,half=top]"));
  for (const x of [-6, -3]) for (let y = 1; y <= 4; y++) set(x, y, -8, y === 4 ? mc("chiseled_stone_bricks") : brick());

  // ---------- Surface: the great dark oak in the south-west ----------
  const trunk: [number, number][] = [[-7, 5], [-6, 5], [-7, 6], [-6, 6]];
  for (const [x, z] of trunk) for (let y = 1; y <= 7; y++) set(x, y, z, mc("dark_oak_log[axis=y]"));
  for (const [x, y, z, a] of [[-5, 6, 5, "x"], [-4, 7, 5, "x"], [-7, 6, 4, "z"], [-7, 7, 3, "z"], [-6, 8, 6, "y"]] as [number, number, number, string][]) set(x, y, z, mc(`dark_oak_log[axis=${a}]`));
  const blobs: [number, number, number, number, number, number][] = [
    [-6, 8.2, 5.2, 3.3, 1.9, 2.9], [-4.2, 7.2, 3.8, 2.2, 1.3, 2.0], [-7.2, 7.4, 3.2, 1.8, 1.2, 1.8], [-5.6, 9.8, 5.6, 2.0, 1.2, 1.8],
  ];
  for (let x = -8; x <= -1; x++)
    for (let z = 0; z <= 7; z++)
      for (let y = 5; y <= 12; y++) {
        let best = 9;
        for (const [bx, by, bz, rx, ry, rz] of blobs) best = Math.min(best, ((x + 0.5 - bx - 0.5) / rx) ** 2 + ((y - by) / ry) ** 2 + ((z + 0.5 - bz - 0.5) / rz) ** 2);
        const jitter = (hash2(x * 7 + y, z, 2) - 0.5) * 0.45;
        if (best > 1 + jitter) continue;
        if (best > 0.55 && hash2(x + y * 13, z, 3) < 0.18) continue;
        if (get(x, y, z) === AIR) set(x, y, z, leaves("dark_oak"));
      }
  for (const [x, z, a] of [[-8, 5, "x"], [-5, 6, "x"], [-7, 7, "z"], [-6, 4, "z"]] as [number, number, string][]) if (get(x, 1, z) === AIR || /grass|fern|poppy|dandelion/.test(get(x, 1, z))) set(x, 1, z, mc(`dark_oak_log[axis=${a}]`));
  for (const [x, z] of [[-8, 3], [-3, 6], [-5, 2], [-2, 4]]) {
    let y = 6;
    while (y < 12 && get(x, y, z) !== leaves("dark_oak")) y++;
    if (y < 12) for (let v = y - 1; v >= y - 2 && v >= 2; v--) if (get(x, v, z) === AIR) set(x, v, z, mc("vine[up=true]"));
  }
  // A small birch by the gate.
  for (let y = 1; y <= 5; y++) set(-7, y, -6, mc("birch_log[axis=y]"));
  for (let x = -8; x <= -6; x++) for (let z = -7; z <= -5; z++) for (let y = 4; y <= 6; y++) if (get(x, y, z) === AIR && !(y === 6 && (x !== -7 && z !== -6))) set(x, y, z, leaves("birch"));
  set(-7, 7, -6, leaves("birch"));

  // ---------- Surface: the south-east smithy yard ----------
  for (const [x, z] of [[3, 4], [6, 4], [3, 7], [6, 7]]) for (let y = 1; y <= 3; y++) set(x, y, z, mc("spruce_fence"));
  for (let x = 3; x <= 6; x++) for (let z = 4; z <= 7; z++) set(x, 4, z, mc("spruce_slab[type=bottom]"));
  set(4, 1, 6, mc("cauldron"));
  set(5, 1, 6, mc("cobblestone"));
  set(5, 1, 7, mc("hay_block[axis=x]")); set(6, 1, 6, mc("hay_block[axis=z]")); set(6, 2, 6, mc("hay_block[axis=x]"));
  set(4, 1, 7, mc("pumpkin"));
  for (const [x, z] of [[1, 6], [2, 6], [1, 7]]) set(x, 1, z, mc("pumpkin"));
  set(5, 2, 6, mc("torch"));

  // ---------- Surface: grass, flowers and torches ----------
  const flowers = ["poppy", "dandelion", "cornflower", "azure_bluet", "oxeye_daisy", "short_grass", "short_grass", "short_grass", "fern", "fern"];
  for (let x = -8; x <= 7; x++)
    for (let z = -8; z <= 7; z++) {
      if (get(x, 1, z) !== AIR) continue;
      const g = x >= -4 && x <= 3 && z >= -4 && z <= 3 ? get(x, 0, z) : "deck";
      if (g !== mc("grass_block")) continue;
      const h = hash2(x, z, 41);
      if (h < 0.3) set(x, 1, z, mc(flowers[Math.floor(hash2(x, z, 42) * flowers.length)]));
    }
  for (const [x, z] of [[-3, -3], [2, 2], [-3, 2]]) { set(x, 1, z, mc("cobblestone_wall")); set(x, 2, z, mc("torch")); }

  // ---------- Chest, mobs and triggers ----------
  const [cx, cy, cz] = EMBERDEEP.chest;
  set(cx, cy, cz, AIR);
  adventure.chest = { pos: [cx, cy, cz], cover: mc("gold_block") };
  const mob = (id: string, x: number, y: number, z: number, yaw = 0): MobPlacement => ({ id: mc(id), pos: [x, y, z], yaw });
  adventure.mobs = [
    mob("sheep", 5.5, 1, 1.5, 2), mob("sheep", -2.5, 1, 5.5, 4), mob("chicken", 1.5, 1, 4.5), mob("chicken", -4.5, 1, -2.5, 1),
    mob("zombie", -4.5, -7, -2.5, 1), mob("zombie", 3.5, -7, 1.5, 3), mob("skeleton", 2.5, -7, -4.5, 2),
    mob("cave_spider", -5.5, (floorAt(-6, -2) ?? -15) + 1, -1.5), mob("cave_spider", 1.5, (floorAt(1, -6) ?? -15) + 1, -5.5), mob("spider", -2.5, -14, 0.5),
  ];
  const lever = (p: Vec3) => ({ pos: p, is: mc("lever[powered=true]") });
  adventure.rules = [
    {
      id: "portcullis",
      when: { blocks: { cells: [lever(EMBERDEEP.leverWest), lever(EMBERDEEP.leverEast)], latch: true } },
      then: [
        { setBlocks: { cells: [-1, 0].flatMap((x) => [-7, -6, -5].map((y) => ({ pos: [x, y, 3] as Vec3, block: AIR }))) } },
        { sound: { sound: mc("block.piston.extend"), pos: [0, -5.5, 3.5] } },
        { summon: { entity: mc("skeleton"), pos: [2.5, -14, -1.5] } },
        { summon: { entity: mc("skeleton"), pos: [-2.5, -14, -2.5] } },
      ],
    },
    {
      id: "seals",
      when: { blocks: { cells: EMBERDEEP.seals.map((p) => ({ pos: [p[0], (floorAt(p[0], p[2]) ?? -15) + 2, p[2]] as Vec3, is: AIR })) } },
      then: [
        { setBlocks: { cells: [{ pos: [-1, -15, 1], block: AIR }, { pos: [0, -15, 1], block: AIR }, { pos: [0, -15, 2], block: AIR }, { pos: [-1, -15, 2], block: mc("ladder[facing=north]") }] } },
        { sound: { sound: mc("block.stone.break"), pos: [0, -14.5, 2] } },
        { summon: { entity: mc("husk"), pos: [-2.5, -14, -2.5] } },
        { summon: { entity: mc("husk"), pos: [2.5, -14, 0.5] } },
        { summon: { entity: mc("stray"), pos: [-0.5, -14, -3.5] } },
      ],
    },
    {
      id: "vault",
      when: { blocks: { cells: [lever(EMBERDEEP.vaultLever), ...EMBERDEEP.seals.map((p) => ({ pos: [p[0], (floorAt(p[0], p[2]) ?? -15) + 2, p[2]] as Vec3, is: AIR }))] }, mobsCleared: true },
      then: [
        { chest: {} },
        { sound: { sound: mc("entity.player.levelup"), pos: [0.5, -16.5, 0.5] } },
        { setBlocks: { cells: [[-3, -3], [2, -3], [-3, 2], [2, 2]].map(([x, z]) => ({ pos: [x, -16, z] as Vec3, block: mc("glowstone") })) } },
      ],
    },
  ];
  EMBERDEEP.seals = EMBERDEEP.seals.map((p) => [p[0], (floorAt(p[0], p[2]) ?? -15) + 2, p[2]]);
  adventure.meta.description = "Climb down the old well, pull both gate levers, break the three rune seals in the lava cavern, then beat the vault guardians and pull the vault lever.";
  adventure.meta.license = "CC-BY-SA-4.0";
  adventure.blocks = w.toCells();
  void world;
  return { adventure, world: w };
}

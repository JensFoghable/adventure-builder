import { GROUNDS, World, newAdventure, Adventure, Vec3, MobPlacement } from "./world";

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
  leverA: [-6, 1, -6] as Vec3,
  leverB: [5, 1, 5] as Vec3,
  seals: [[-4, -7, -4], [3, -7, -4], [-4, -7, 3]] as Vec3[],
  vaultLever: [-1, -11, -2] as Vec3,
  chest: [0, -12, 0] as Vec3,
};

export function emberdeepKeep(ring: 16 | 20 = 20): { adventure: Adventure; world: World } {
  const plate = { id: ring === 20 ? "huge" : "large-open", label: "", ring: [ring, ring] as [number, number], opening: [12, 12] as [number, number], note: "" };
  const { adventure } = newAdventure("Emberdeep Keep", "Jensfoghable", "LEGENDARY", plate, 14, GROUNDS[0]);
  adventure.plate.height = 16;
  const w = new World(adventure.plate);
  w.fillGround(GROUNDS[0]);
  const r = rng(20261129);
  const set = (x: number, y: number, z: number, s: string) => w.set(x, y, z, s);
  const get = (x: number, y: number, z: number) => w.get(x, y, z);
  const pick = <T,>(items: [T, number][]): T => {
    let t = r() * items.reduce((s, [, wgt]) => s + wgt, 0);
    for (const [v, wgt] of items) if ((t -= wgt) <= 0) return v;
    return items[0][0];
  };
  const brick = () => pick([[mc("stone_bricks"), 6], [mc("mossy_stone_bricks"), 2], [mc("cracked_stone_bricks"), 2]]);
  const cobble = () => pick([[mc("cobblestone"), 3], [mc("mossy_cobblestone"), 2]]);
  const leaves = (kind: string) => mc(`${kind}_leaves[persistent=true]`);
  const H0 = -6, H1 = 5;
  const lo = -ring / 2, hi = ring / 2 - 1;
  const deck = (ring - 12) / 2;
  const inHole = (x: number, z: number) => x >= H0 && x <= H1 && z >= H0 && z <= H1;
  const ringOf = (x: number, z: number) => Math.min(x - H0, H1 - x, z - H0, H1 - z);
  const onDeck = (x: number, z: number) => x >= lo && x <= hi && z >= lo && z <= hi && !inHole(x, z);

  // ---------- The pit: rim, ledge, glass floor, chamber ----------
  for (let x = H0; x <= H1; x++)
    for (let z = H0; z <= H1; z++) {
      const d = ringOf(x, z);
      for (let y = -13; y <= 0; y++) {
        if (d === 0) {
          const corner = (x === H0 || x === H1) && (z === H0 || z === H1);
          set(x, y, z, y === 0 ? (corner ? mc("chiseled_stone_bricks") : mc("polished_andesite")) : y === -6 ? mc("chiseled_stone_bricks") : brick());
        } else if (d === 1) {
          if (y >= -1) set(x, y, z, AIR);
          else if (y >= -4) set(x, y, z, y === -2 ? mc("stone_bricks") : brick());
          else if (y >= -8) set(x, y, z, AIR);
          else if (y === -9) set(x, y, z, (x + z) & 1 ? mc("polished_andesite") : mc("stone_bricks"));
        } else {
          if (y >= -3) set(x, y, z, AIR);
          else if (y === -4) set(x, y, z, mc("glass"));
          else if (y >= -8) set(x, y, z, AIR);
          else if (y === -9) set(x, y, z, (x + z) & 1 ? mc("polished_andesite") : mc("stone_bricks"));
        }
      }
    }
  set(H0, 0, H0, mc("gold_block"));
  set(H1, 0, H1, mc("gold_block"));
  set(EMBERDEEP.leverA[0], 1, EMBERDEEP.leverA[2], mc("lever[face=floor,facing=south,powered=false]"));
  set(EMBERDEEP.leverB[0], 1, EMBERDEEP.leverB[2], mc("lever[face=floor,facing=north,powered=false]"));
  for (const [x, z] of [[H1, H0], [H0, H1]]) { set(x, 1, z, mc("stone_brick_wall")); set(x, 2, z, mc("torch")); }
  for (const [x, z] of [[H0 + 1, H0 + 1], [H1 - 1, H0 + 1], [H0 + 1, H1 - 1], [H1 - 1, H1 - 1]]) set(x, -1, z, mc("torch"));
  for (let i = H0 + 2; i <= H1 - 2; i += 3) {
    set(H0 + 1, -6, i, mc("wall_torch[facing=east]"));
    set(H1 - 1, -6, i, mc("wall_torch[facing=west]"));
    set(i, -6, H1 - 1, mc("wall_torch[facing=north]"));
  }
  // Ladder from the ledge down through the glass into the chamber.
  for (let y = -8; y <= -5; y++) set(0, y, -5, mc("stone_bricks"));
  for (let y = -8; y <= -2; y++) if (y !== -4) set(0, y, -4, mc("ladder[facing=south]"));
  // The three rune seals, seen through the glass.
  for (const [sx, sy, sz] of EMBERDEEP.seals) {
    set(sx, sy - 1, sz, mc("chiseled_stone_bricks"));
    set(sx, sy, sz, mc("magenta_glazed_terracotta"));
  }
  // Lava in the fourth inner corner, sunk into the floor so it cannot run.
  for (const [x, z] of [[3, 3], [2, 3], [3, 2]]) set(x, -9, z, mc("lava"));

  // ---------- The vault under the hatch ----------
  for (let x = -3; x <= 2; x++)
    for (let z = -3; z <= 2; z++)
      for (let y = -13; y <= -10; y++) {
        const wall = x === -3 || x === 2 || z === -3 || z === 2;
        if (y === -13) set(x, y, z, wall ? mc("stone_bricks") : (x + z) & 1 ? mc("gold_block") : mc("chiseled_stone_bricks"));
        else if (wall) set(x, y, z, y === -11 ? ((x + z) & 1 ? mc("gold_block") : mc("chiseled_stone_bricks")) : y === -12 ? mc("bookshelf") : mc("stone_bricks"));
        else set(x, y, z, AIR);
      }
  for (let x = -2; x <= 1; x++)
    for (let z = -2; z <= 1; z++) set(x, -9, z, x === -2 || x === 1 || z === -2 || z === 1 ? mc("chiseled_stone_bricks") : mc("cracked_stone_bricks"));
  for (let y = -12; y <= -10; y++) { set(1, y, 1, mc("ladder[facing=north]")); set(1, y, 2, mc("stone_bricks")); }
  const [vx, vy, vz] = EMBERDEEP.vaultLever;
  set(vx, vy, vz - 1, mc("gold_block"));
  set(vx, vy, vz, mc("lever[face=wall,facing=south,powered=false]"));
  set(vx - 1, vy, vz, mc("redstone_wall_torch[facing=south,lit=true]"));
  set(vx + 1, vy, vz, mc("redstone_wall_torch[facing=south,lit=true]"));
  const vaultCorners: [number, number][] = [[-2, -2], [1, -2], [-2, 1]];
  for (const [x, z] of vaultCorners) set(x, -10, z, mc("cobweb"));

  // ---------- Surface on the deck ----------
  // Ruined tower in the north-east corner.
  const tw = Math.min(4, deck), TX1 = hi, TX0 = hi - tw + 1, TZ0 = lo, TZ1 = lo + tw - 1;
  const top = deck >= 4 ? 12 : 9;
  for (let x = TX0; x <= TX1; x++)
    for (let z = TZ0; z <= TZ1; z++) {
      const wall = tw <= 2 || x === TX0 || x === TX1 || z === TZ0 || z === TZ1;
      if (!wall) continue;
      const t = x === TX0 || z === TZ1 ? top - 2 - Math.floor(hash2(x, z, 4) * 2) : top;
      for (let y = 1; y <= t; y++) set(x, y, z, y <= 2 ? cobble() : brick());
      if (t === top && (x + z) % 2 === 0) set(x, top + 1, z, mc("stone_brick_wall"));
    }
  if (tw >= 4) {
    for (const [x, y, z] of [[TX0, 4, TZ0 + 1], [TX0, 8, TZ0 + 2], [TX0 + 1, 6, TZ1], [TX1, 9, TZ0 + 2]]) set(x, y, z, mc("iron_bars"));
    for (let y = 1; y <= 2; y++) set(TX0 + 1, y, TZ1, AIR);
    for (let x = TX0 + 1; x <= TX1 - 1; x++) for (let z = TZ0 + 1; z <= TZ1 - 1; z++) set(x, top - 2, z, mc("spruce_planks"));
    for (let y = top - 1; y <= top + 3; y++) set(TX1 - 1, y, TZ0 + 1, mc("dark_oak_fence"));
    set(TX1 - 2, top + 3, TZ0 + 1, mc("red_wool"));
    set(TX1 - 2, top + 2, TZ0 + 1, mc("red_wool"));
    set(TX1 - 3, top + 3, TZ0 + 1, mc("red_wool"));
    for (let x = TX0; x <= TX1; x++) {
      const z = TZ1 + 1, len = 2 + Math.floor(hash2(x, z, 8) * 5);
      for (let y = top - 3; y > top - 3 - len && y >= 1; y--) if (get(x, y, TZ1) !== AIR && get(x, y, z) === AIR && onDeck(x, z)) set(x, y, z, mc("vine[north=true]"));
    }
    for (let z = TZ0; z <= TZ1; z++) {
      const x = TX0 - 1, len = 1 + Math.floor(hash2(x, z, 9) * 4);
      for (let y = top - 4; y > top - 4 - len && y >= 1; y--) if (get(TX0, y, z) !== AIR && get(x, y, z) === AIR && onDeck(x, z)) set(x, y, z, mc("vine[east=true]"));
    }
  }
  // Low broken walls along the north and east edges.
  for (let x = lo + 4; x < TX0 - 1; x++) {
    const h = Math.max(0, Math.round(smooth(x, 0, 21, 2.2) * 3.4));
    for (let y = 1; y <= h; y++) set(x, y, lo, y === 1 ? cobble() : brick());
  }
  for (let z = TZ1 + 2; z <= hi - 5; z++) {
    const h = Math.max(0, Math.round(smooth(0, z, 23, 2) * 2.6));
    for (let y = 1; y <= h; y++) set(hi, y, z, y === 1 ? cobble() : brick());
  }
  // The great dark oak in the south-west corner.
  const tx = lo + Math.max(0, deck - 3), tz = hi - 1 - Math.max(0, deck - 3);
  for (const [x, z] of [[tx, tz], [tx + 1, tz], [tx, tz + 1], [tx + 1, tz + 1]]) for (let y = 1; y <= 7; y++) set(x, y, z, mc("dark_oak_log[axis=y]"));
  const blobs: [number, number, number, number, number, number][] = [
    [tx + 1, 8.2, tz + 0.5, 3.0, 1.8, 2.8], [tx + 2.6, 7.2, tz - 1.2, 1.9, 1.2, 1.8], [tx - 0.2, 7.4, tz - 1.6, 1.6, 1.1, 1.6], [tx + 0.8, 9.8, tz + 0.8, 1.9, 1.1, 1.7],
  ];
  for (let x = lo; x <= hi; x++)
    for (let z = lo; z <= hi; z++)
      for (let y = 5; y <= 12; y++) {
        let best = 9;
        for (const [bx, by, bz, rx, ry, rz] of blobs) best = Math.min(best, ((x - bx) / rx) ** 2 + ((y - by) / ry) ** 2 + ((z - bz) / rz) ** 2);
        const jitter = (hash2(x * 7 + y, z, 2) - 0.5) * 0.45;
        if (best > 1 + jitter) continue;
        if (best > 0.55 && hash2(x + y * 13, z, 3) < 0.18) continue;
        if (get(x, y, z) === AIR) set(x, y, z, leaves("dark_oak"));
      }
  for (const [x, z, a] of [[tx - 1, tz, "x"], [tx + 2, tz + 1, "x"], [tx, tz - 1, "z"], [tx + 1, tz + 2, "z"]] as [number, number, string][]) if (onDeck(x, z) && get(x, 1, z) === AIR) set(x, 1, z, mc(`dark_oak_log[axis=${a}]`));
  // A birch in the north-west corner.
  const bx = lo + 1, bz = lo + 2;
  for (let y = 1; y <= 5; y++) set(bx, y, bz, mc("birch_log[axis=y]"));
  for (let x = bx - 1; x <= bx + 1; x++) for (let z = bz - 1; z <= bz + 1; z++) for (let y = 4; y <= 6; y++) if (get(x, y, z) === AIR && x >= lo && !(y === 6 && x !== bx && z !== bz)) set(x, y, z, leaves("birch"));
  set(bx, 7, bz, leaves("birch"));
  // A smithy shelter in the south-east corner.
  if (deck >= 4) {
    const sx0 = hi - 3, sz0 = hi - 3;
    for (const [x, z] of [[sx0, sz0], [hi, sz0], [sx0, hi], [hi, hi]]) for (let y = 1; y <= 3; y++) set(x, y, z, mc("spruce_fence"));
    for (let x = sx0; x <= hi; x++) for (let z = sz0; z <= hi; z++) set(x, 4, z, mc("spruce_slab[type=bottom]"));
    set(sx0 + 1, 1, hi - 1, mc("cauldron"));
    set(sx0 + 2, 1, hi - 1, mc("cobblestone"));
    set(sx0 + 2, 2, hi - 1, mc("torch"));
    set(sx0 + 2, 1, hi, mc("hay_block[axis=x]"));
    set(hi, 1, hi - 1, mc("hay_block[axis=z]"));
    set(hi, 2, hi - 1, mc("hay_block[axis=x]"));
    set(sx0 + 1, 1, hi, mc("pumpkin"));
    for (const [x, z] of [[sx0 - 2, hi], [sx0 - 1, hi], [sx0 - 2, hi - 1]]) set(x, 1, z, mc("pumpkin"));
  }

  // ---------- Chest, mobs and triggers ----------
  const [cx, cy, cz] = EMBERDEEP.chest;
  set(cx, cy, cz, AIR);
  adventure.chest = { pos: [cx, cy, cz], cover: mc("gold_block") };
  const mob = (id: string, x: number, y: number, z: number, yaw = 0): MobPlacement => ({ id: mc(id), pos: [x, y, z], yaw });
  const deckMid = (12 + deck) / 2;
  adventure.mobs = [mob("zombie", -1.5, -8, 1.5, 1), mob("zombie", 2.5, -8, -2.5, 3), mob("spider", -0.5, -8, -0.5)];
  if (deck >= 4) adventure.mobs.push(mob("sheep", deckMid - 0.5, 1, 1.5, 2), mob("sheep", -1.5, 1, deckMid - 0.5, 4), mob("chicken", 1.5, 1, -deckMid + 0.5), mob("chicken", -deckMid + 0.5, 1, -1.5, 1));
  const lever = (p: Vec3) => ({ pos: p, is: mc("lever[powered=true]") });
  const sealCells = EMBERDEEP.seals.map((p) => ({ pos: p, is: AIR }));
  const glass: { pos: Vec3; block: string }[] = [];
  for (let x = H0 + 2; x <= H1 - 2; x++) for (let z = H0 + 2; z <= H1 - 2; z++) glass.push({ pos: [x, -4, z], block: x === 0 && z === -4 ? mc("ladder[facing=south]") : mc("cave_air") });
  const hatch: { pos: Vec3; block: string }[] = [];
  for (let x = -2; x <= 1; x++) for (let z = -2; z <= 1; z++) hatch.push({ pos: [x, -9, z], block: x === 1 && z === 1 ? mc("ladder[facing=north]") : AIR });
  adventure.rules = [
    {
      id: "glass",
      when: { blocks: { cells: [lever(EMBERDEEP.leverA), lever(EMBERDEEP.leverB)], latch: true } },
      then: [
        { setBlocks: { cells: glass } },
        { sound: { sound: mc("block.piston.extend"), pos: [0, -3, 0], volume: 2 } },
        ...([[-3, -3], [3, -3], [-3, 3], [3, 3]] as [number, number][]).map(([x, z]) => ({ sound: { sound: mc("block.glass.break"), pos: [x, -3, z] as Vec3, volume: 2 } })),
      ],
    },
    {
      id: "alarm",
      when: { blocks: { cells: glass.map((g) => ({ pos: g.pos, is: AIR })), min: 1, latch: true } },
      then: [
        { sound: { sound: mc("entity.generic.explode"), pos: [0, -2, 0], volume: 4 } },
        { sound: { sound: mc("entity.zombie.ambient"), pos: [0, -1, 0], volume: 4 } },
        ...([[-4.5, -1, -4.5], [4.5, -1, -4.5], [-4.5, -1, 4.5], [4.5, -1, 4.5], [-0.5, -1, 4.5], [-4.5, -1, -0.5]] as Vec3[]).map((pos) => ({ summon: { entity: mc("zombie"), pos } })),
        ...([[3.5, -1, -0.5], [-0.5, -1, -4.5], [0.5, -8, 0.5]] as Vec3[]).map((pos) => ({ summon: { entity: mc("skeleton"), pos } })),
        ...([[-2.5, -8, 2.5], [2.5, -8, 0.5]] as Vec3[]).map((pos) => ({ summon: { entity: mc("zombie"), pos } })),
      ],
    },
    {
      id: "seals",
      when: { blocks: { cells: sealCells } },
      then: [
        { setBlocks: { cells: hatch } },
        { sound: { sound: mc("block.stone.break"), pos: [0, -9, 0] } },
        { summon: { entity: mc("skeleton"), pos: [-1.5, -12, 0.5] } },
      ],
    },
    {
      id: "vault",
      when: { blocks: { cells: [lever(EMBERDEEP.vaultLever), ...sealCells] } },
      then: [
        { chest: {} },
        { sound: { sound: mc("entity.player.levelup"), pos: [0.5, -11.5, 0.5] } },
        { setBlocks: { cells: vaultCorners.map(([x, z]) => ({ pos: [x, -10, z] as Vec3, block: mc("glowstone") })) } },
      ],
    },
  ];
  adventure.meta.description = "Pull the two levers on the rim to open the glass. Do not break the glass yourself: that sounds the alarm. Then smash the three purple seals, climb into the vault and pull its lever.";
  adventure.meta.license = "CC-BY-SA-4.0";
  adventure.blocks = w.toCells();
  return { adventure, world: w };
}

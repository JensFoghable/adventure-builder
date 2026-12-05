import { Vec3, Action } from "../world";
import { AIR, CAVE, H0, H1, LO, HI, Level, blocks, gone, holds, hugeLevel, mc, mirrorX, mob, sound, summon, hash3 } from "./kit";

const mx = (x: number) => -1 - x;
const flip = (p: Vec3): Vec3 => [mx(p[0]), p[1], p[2]];

export const MIRRORGROVE = {
  firstRound: [
    { pos: [2, -5, -4] as Vec3, wrong: "pumpkin", right: "melon" },
    { pos: [4, -3, -4] as Vec3, wrong: "birch_log[axis=y]", right: "jungle_log[axis=y]" },
    { pos: [2, -6, 0] as Vec3, wrong: "cobblestone", right: "mossy_cobblestone" },
    { pos: [1, -6, 4] as Vec3, wrong: "white_wool", right: "yellow_wool" },
  ],
  secondRound: [
    { pos: [-5, -4, 3] as Vec3, wrong: "spruce_log[axis=y]" },
    { pos: [-4, -6, -3] as Vec3, wrong: "cracked_stone_bricks" },
    { pos: [-3, -5, 3] as Vec3, wrong: "melon" },
    { pos: [-6, -4, 2] as Vec3, wrong: "oak_planks" },
  ],
  chest: [-1, -5, -1] as Vec3,
  marker: [-6, -9, 0] as Vec3,
};

export function mirrorgroveTemple(): Level {
  const { adventure, w, set, get } = hugeLevel("Mirrorgrove Temple", "grass");
  const M = MIRRORGROVE;
  const both = (x: number, y: number, z: number, s: string) => { set(x, y, z, s); set(mx(x), y, z, mirrorX(s)); };
  const stone = (x: number, y: number, z: number, seed: number) => {
    const h = hash3(Math.min(x, mx(x)), y, z, seed);
    return h < 0.45 ? mc("mossy_stone_bricks") : h < 0.85 ? mc("stone_bricks") : h < 0.93 ? mc("cobblestone") : mc("mossy_cobblestone");
  };

  // ---------- The sunken court: rim wall, two shrines, the glass mirror between them ----------
  for (let x = H0; x <= H1; x++)
    for (let z = H0; z <= H1; z++) {
      const rim = x === H0 || x === H1 || z === H0 || z === H1;
      const channel = x === -1 || x === 0;
      for (let y = -12; y <= 0; y++) {
        if (rim) {
          if (y === 0) set(x, y, z, (x === H0 || x === H1) && (z === H0 || z === H1) || channel ? mc("chiseled_stone_bricks") : mc("stone_bricks"));
          else if (y >= -6) set(x, y, z, y === -1 ? mc("chiseled_stone_bricks") : stone(x, y, z, 3));
        } else if (y === -6) set(x, y, z, channel ? mc("polished_andesite") : stone(x, y, z, 7));
        else if (y > -6) set(x, y, z, channel && y <= -1 ? mc("glass") : AIR);
      }
    }
  // West shrine, mirrored onto the east.
  set(-3, -6, 0, mc("mossy_cobblestone")); set(2, -6, 0, mc("mossy_cobblestone"));
  set(-4, -6, -3, mc("stone_bricks")); set(3, -6, -3, mc("stone_bricks"));
  for (const z of [-5, 4]) both(-2, -6, z, mc("yellow_wool"));
  for (const z of [-4, 3]) {
    for (let y = -5; y <= -2; y++) both(-5, y, z, mc("jungle_log[axis=y]"));
    both(-5, -1, z, mc("chiseled_stone_bricks"));
  }
  for (const z of [-1, 0]) {
    both(-5, -5, z, mc("chiseled_stone_bricks"));
    both(-5, -4, z, mc("bone_block[axis=y]"));
    both(-4, -5, z, mc("stone_brick_stairs[facing=west,half=bottom]"));
  }
  both(-3, -5, -4, mc("melon"));
  both(-3, -5, 3, mc("pumpkin"));
  for (const z of [1, 2]) for (const y of [-5, -4]) both(-6, y, z, mc("bookshelf"));
  for (const z of [-3, -2]) for (const y of [-5, -4]) both(-6, y, z, mc("mossy_cobblestone_wall"));
  // The reflection is not quite right.
  for (const c of M.firstRound) set(...c.pos, mc(c.wrong));
  set(...M.chest, AIR);

  // ---------- The deck: everything mirrored ----------
  const tree = (tx: number, tz: number) => {
    for (let y = 1; y <= 7; y++) both(tx, y, tz, mc("jungle_log[axis=y]"));
    for (let x = tx - 3; x <= tx + 3; x++)
      for (let z = tz - 3; z <= tz + 3; z++)
        for (let y = 5; y <= 10; y++) {
          const dd = ((x - tx) / 2.8) ** 2 + ((y - 8) / 1.9) ** 2 + ((z - tz) / 2.8) ** 2;
          if (dd > 1 + (hash3(Math.min(x, mx(x)), y, z, 11) - 0.5) * 0.4) continue;
          if (x > -7 && x < 6 && z > -7 && z < 6) continue;
          if (x >= 0) continue;
          if (get(x, y, z) === AIR) both(x, y, z, mc("jungle_leaves[persistent=true]"));
        }
    for (const [dx, dz] of [[1, 0], [0, 1], [0, -1]]) if (get(tx + dx, 1, tz + dz) === AIR) both(tx + dx, 1, tz + dz, mc("jungle_log[axis=" + (dx ? "x" : "z") + "]"));
  };
  tree(-9, -9);
  for (const z of [-10, 9]) {
    for (let y = 1; y <= 3; y++) both(-2, y, z, y === 3 ? mc("chiseled_stone_bricks") : mc("mossy_stone_bricks"));
    both(-2, 4, z, mc("stone_brick_slab[type=bottom]"));
    both(-1, 4, z, mc("stone_brick_slab[type=bottom]"));
  }
  for (let y = 1; y <= 3; y++) both(-9, y, 8, y === 3 ? mc("polished_andesite") : mc("mossy_stone_bricks"));
  both(-9, 4, 8, mc("chiseled_stone_bricks"));
  both(-8, 1, 8, mc("mossy_cobblestone_wall"));
  both(-9, 1, 7, mc("mossy_cobblestone_wall"));

  // ---------- Chest, mobs and triggers ----------
  adventure.chest = { pos: M.chest, cover: mc("glass") };
  adventure.mobs = [mob("zombie", -3.5, -5, -1.5, 1), mob("zombie", 2.5, -5, -1.5, 3), mob("chicken", -8.5, 1, 1.5), mob("chicken", 7.5, 1, 1.5)];

  const glass: Vec3[] = [];
  for (let z = -5; z <= 4; z++) for (let y = -5; y <= -1; y++) for (const x of [-1, 0]) if (!(x === M.chest[0] && y === M.chest[1] && z === M.chest[2])) glass.push([x, y, z]);
  const topRow = glass.filter((p) => p[1] === -1);
  const lower = glass.filter((p) => p[1] < -1);
  const isFirst = (p: Vec3) => M.firstRound.some((c) => c.pos.join() === p.join());
  const isSecond = (p: Vec3) => M.secondRound.some((c) => c.pos.join() === p.join());
  const decoys = (west: boolean): Vec3[] => {
    const out: Vec3[] = [];
    for (let x = west ? H0 : 1; x <= (west ? -2 : H1); x++)
      for (let z = H0 + 1; z <= H1 - 1; z++)
        for (let y = -6; y <= -1; y++) {
          const s = get(x, y, z);
          if (s === AIR || (x === H0 || x === H1) && !/bookshelf|cobblestone_wall/.test(s)) continue;
          if (isFirst([x, y, z]) || isSecond([x, y, z])) continue;
          const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => get(x + dx, y + dy, z + dz) === AIR);
          if (open) out.push([x, y, z]);
        }
    return out;
  };
  const west = decoys(true), east = decoys(false);
  const deck: Vec3[] = [[-8.5, 1, -4.5], [7.5, 1, -4.5], [-8.5, 1, 4.5], [7.5, 1, 4.5], [-4.5, 1, -8.5], [3.5, 1, -8.5], [-4.5, 1, 8.5], [3.5, 1, 8.5]];
  const floor: Vec3[] = [[-3.5, -5, 1.5], [2.5, -5, 1.5], [-2.5, -5, -2.5], [1.5, -5, -2.5]];
  let zi = 0;
  const z = () => summon("zombie", deck[zi++ % deck.length]);

  adventure.rules = [
    {
      id: "reflection",
      when: { blocks: { cells: M.firstRound.map((c) => gone(c.pos)) } },
      then: [
        blocks([...M.firstRound.map((c) => [c.pos, mc(c.right)] as [Vec3, string]), ...M.secondRound.map((c) => [c.pos, mc(c.wrong)] as [Vec3, string]), [M.marker, mc("bone_block[axis=x]")]]),
        blocks(topRow.map((p) => [p, CAVE])),
        sound("block.glass.break", [-0.5, -1, -3], 3),
        sound("block.glass.break", [-0.5, -1, 2], 3),
        sound("block.note_block.pling", [-0.5, -1, -0.5], 3),
      ],
    },
    {
      id: "original",
      when: { blocks: { cells: [...M.secondRound.map((c) => gone(c.pos)), holds(M.marker, mc("bone_block[axis=x]"))] } },
      then: [
        blocks(lower.map((p) => [p, CAVE])),
        { chest: {} },
        sound("block.glass.break", [-0.5, -3, -3], 4),
        sound("block.glass.break", [-0.5, -3, 2], 4),
        sound("entity.player.levelup", [-0.5, -4, -0.5], 3),
        z(), z(),
      ],
    },
    {
      id: "alarm",
      when: { blocks: { cells: glass.map(gone), min: 1, latch: true } },
      then: [sound("entity.generic.explode", [-0.5, -2, -0.5], 4), sound("entity.zombie.ambient", [-0.5, 0, -0.5], 4), z(), z(), z(), summon("skeleton", floor[0]), summon("skeleton", floor[1])],
    },
    {
      id: "trap_east",
      when: { blocks: { cells: east.map(gone), min: 1, latch: true } },
      then: [sound("entity.creeper.primed", [2.5, -4, -0.5], 3), z(), z(), summon("zombie", floor[3])] as Action[],
    },
    {
      id: "trap_west",
      when: { blocks: { cells: west.map(gone), min: 1, latch: true } },
      then: [sound("entity.creeper.primed", [-3.5, -4, -0.5], 3), z(), z(), summon("zombie", floor[2])] as Action[],
    },
    {
      id: "trap_many",
      when: { blocks: { cells: [...west, ...east].map(gone), min: 4, latch: true } },
      then: [sound("entity.generic.explode", [-0.5, -2, -0.5], 4), z(), z(), z(), summon("skeleton", floor[0]), summon("skeleton", floor[1])],
    },
  ];
  adventure.meta.description = "Two shrines face each other across a glass mirror. The east one is a reflection with four things wrong: break those four. Then the mirror cracks and the west shrine changes in four places: break those too, and the mirror shatters around the chest. Breaking anything that is right, or the mirror itself, wakes the guards.";
  adventure.blocks = w.toCells();

  const brk = (p: Vec3, note: string, fires: string[] = []) => ({ act: "break" as const, pos: p, note, fires });
  return {
    adventure,
    world: w,
    solve: [
      ...M.firstRound.map((c, i) => brk(c.pos, "east: " + c.wrong, i === 3 ? ["reflection"] : [])),
      ...M.secondRound.map((c, i) => brk(c.pos, "west: " + c.wrong, i === 3 ? ["original"] : [])),
    ],
    wrong: [
      { name: "break the mirror", steps: [brk([0, -3, 2], "")], fires: ["alarm"] },
      { name: "break a right block in the east", steps: [brk(flip([-4, -6, 1]), "")], fires: ["trap_east"] },
      { name: "break a block in the west in round one", steps: [brk([-2, -6, 1], "")], fires: ["trap_west"] },
      { name: "break four right blocks", steps: [brk([-2, -6, 1], ""), brk([-2, -6, 2], ""), brk([1, -6, 1], ""), brk([1, -6, 2], "")], fires: ["trap_east", "trap_west", "trap_many"] },
      { name: "second round without the first", steps: M.secondRound.map((c) => brk(c.pos, "")), fires: [], quiet: ["original"] },
    ],
  };
}

export const MIRROR_BOUNDS = { LO, HI };

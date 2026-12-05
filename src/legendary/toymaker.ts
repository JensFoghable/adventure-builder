import { Vec3 } from "../world";
import { AIR, Level, Step, blocks, hash3, hugeLevel, mc, mob, on, sound, summon } from "./kit";

const COLORS = ["red_wool", "yellow_wool", "blue_wool", "orange_wool"];
const SHELF_X0 = -4;
const ODD = { col: 2, row: 1, is: "red_wool" };
const PANTRY: { pos: Vec3; block: string; right: boolean }[] = [
  { pos: [1, 0, 1], block: "melon", right: true },
  { pos: [2, 0, 1], block: "pumpkin", right: false },
  { pos: [3, 0, 1], block: "white_wool", right: true },
  { pos: [1, 0, 2], block: "red_mushroom_block", right: false },
  { pos: [2, 0, 2], block: "brown_mushroom_block", right: true },
  { pos: [3, 0, 2], block: "hay_block[axis=y]", right: false },
];
const RECIPE: [Vec3, string][] = [[[4, 2, -3], "green_wool"], [[4, 2, -2], "white_wool"], [[4, 2, -1], "brown_wool"]];

export const TOYMAKER = {
  lever: [2, 1, -3] as Vec3,
  chest: [-2, 0, 2] as Vec3,
  odd: [SHELF_X0 + ODD.col, ODD.row, -3] as Vec3,
};

export function toymakersHouse(): Level {
  const { adventure, w, set } = hugeLevel("The Toymaker's House", "grass", 4);
  const T = TOYMAKER;

  // ---------- The house, sunk one block, with its roof lifted off ----------
  const room = (x: number, z: number) => (x <= -1 ? (z <= -1 ? "workshop" : "bedroom") : z <= -1 ? "kitchen" : "pantry");
  const FLOOR: Record<string, string> = { workshop: "spruce_planks", bedroom: "oak_planks", kitchen: "polished_andesite", pantry: "stone_bricks" };
  for (let x = -5; x <= 4; x++)
    for (let z = -4; z <= 3; z++) {
      const outer = x === -5 || x === 4 || z === -4 || z === 3;
      const corner = (x === -5 || x === 4) && (z === -4 || z === 3);
      const inner = (x === 0 && z >= -3 && z <= 2) || (z === 0 && x >= -4 && x <= 3);
      const door = (x === 0 && (z === -2 || z === 1)) || (z === 0 && (x === -2 || x === 2));
      set(x, -1, z, mc(outer || inner ? "stripped_oak_log[axis=y]" : FLOOR[room(x, z)]));
      for (const y of [0, 1]) set(x, y, z, corner ? mc("stripped_oak_log[axis=y]") : outer || (inner && !door) ? mc("white_terracotta") : AIR);
      if (!outer && !inner) set(x, 2, z, AIR);
    }

  // ---------- The workshop: a shelf of toy blocks in a pattern, one of them out of place ----------
  for (let row = 0; row <= 2; row++)
    for (let col = 0; col < 4; col++) {
      const right = COLORS[(col + (2 - row)) % 4];
      const odd = row === ODD.row && col === ODD.col;
      set(SHELF_X0 + col, row, -3, mc(odd ? ODD.is : right));
    }
  set(-4, 0, -1, mc("spruce_planks")); set(-3, 0, -1, mc("spruce_slab[type=top]"));
  set(-1, 0, -1, mc("spruce_fence")); set(-1, 1, -1, mc("brown_wool"));

  // ---------- The kitchen: a counter, a table and an empty recipe card on the wall ----------
  for (let x = 1; x <= 3; x++) set(x, 0, -3, mc("polished_andesite"));
  set(2, 0, -1, mc("oak_fence")); set(2, 1, -1, mc("oak_slab[type=bottom]"));
  set(1, 0, -1, mc("oak_stairs[facing=east]"));
  for (const [p] of RECIPE) set(p[0], p[1], p[2], mc("oak_slab[type=bottom]"));

  // ---------- The pantry: six crates ----------
  for (const c of PANTRY) set(...c.pos, mc(c.block));

  // ---------- The bedroom: a bed, a rug, a music box and the toy box ----------
  set(-4, 0, 1, mc("red_wool")); set(-4, 0, 2, mc("white_wool"));
  set(-3, 0, 1, mc("blue_carpet")); set(-3, 0, 2, mc("blue_carpet"));
  set(-1, 0, 2, mc("spruce_planks")); set(-1, 1, 2, mc("potted_dandelion"));
  set(-1, 0, 1, mc("note_block"));
  set(...T.chest, AIR);

  // ---------- The garden: hedges, a path, and the roof lying where he put it ----------
  for (let x = -6; x <= 5; x++) for (const z of [-6, 5]) if (hash3(x, 0, z, 91) < 0.8) set(x, 1, z, mc("oak_leaves[persistent=true]"));
  for (let z = -5; z <= 4; z++) for (const x of [-6, 5]) if (hash3(x, 0, z, 92) < 0.8) set(x, 1, z, mc("oak_leaves[persistent=true]"));
  for (let z = 4; z <= 5; z++) for (const x of [-1, 0]) { set(x, 0, z, mc("dirt_path")); set(x, 1, z, AIR); }
  for (let x = -5; x <= 4; x++) {
    set(x, 1, 6, mc("dark_oak_stairs[facing=north]"));
    set(x, 1, 7, mc("dark_oak_planks")); set(x, 2, 7, mc("dark_oak_stairs[facing=north]"));
    set(x, 1, 8, mc("dark_oak_planks")); set(x, 2, 8, mc("dark_oak_planks")); set(x, 3, 8, mc("dark_oak_slab[type=bottom]"));
    set(x, 1, 9, mc("dark_oak_planks")); set(x, 2, 9, mc("dark_oak_stairs[facing=south]"));
  }
  for (let y = 3; y <= 5; y++) set(2, y, 9 - 1, mc("bricks"));
  for (const [x, z] of [[-8, -3], [7, 1], [-8, 4]] as [number, number][]) { set(x, 1, z, mc("spruce_planks")); set(x, 2, z, mc("potted_poppy")); }

  // ---------- Chest, mobs and triggers ----------
  adventure.chest = { pos: T.chest, cover: mc("spruce_planks") };
  adventure.mobs = [mob("cat", -2.5, 0, 1.5, 1)];
  const SPOTS: Vec3[] = [[-3.5, 1, 4.5], [2.5, 1, 4.5], [6.5, 1, -2.5], [-6.5, 1, -0.5]];
  const jack = (p: Vec3, block: string, i: number, id: string) => ({
    id,
    when: { blocks: { cells: [{ pos: p, is: AIR }] } },
    then: [blocks([[p, mc(block)]]), sound("entity.creeper.primed", [p[0] + 0.5, 1, p[2] + 0.5], 2), sound("entity.zombie.ambient", [p[0] + 0.5, 1, p[2] + 0.5], 3), summon(i % 3 === 2 ? "skeleton" : "zombie", SPOTS[i % SPOTS.length])],
  });
  const shelfRules = [];
  let n = 0;
  for (let row = 0; row <= 2; row++)
    for (let col = 0; col < 4; col++) {
      if (row === ODD.row && col === ODD.col) continue;
      shelfRules.push(jack([SHELF_X0 + col, row, -3], COLORS[(col + (2 - row)) % 4], n, `toy${++n}`));
    }
  const wrongCrates = PANTRY.filter((c) => !c.right);
  adventure.rules = [
    {
      id: "shelf",
      when: { blocks: { cells: [{ pos: T.odd, is: AIR }] } },
      then: [blocks([[T.lever, mc("lever[face=floor,facing=north,powered=false]")]]), sound("block.note_block.pling", [-1.5, 1, -2.5], 3), sound("block.piston.extend", [2.5, 1, -2.5], 2)],
    },
    {
      id: "oven",
      when: { blocks: { cells: [on(T.lever)] } },
      then: [blocks(RECIPE.map(([p, b]) => [p, mc(b)] as [Vec3, string])), sound("block.note_block.pling", [3.5, 2, -1.5], 3)],
    },
    {
      id: "bake",
      when: { blocks: { cells: [{ pos: RECIPE[0][0], is: mc(RECIPE[0][1]) }, ...PANTRY.map((c) => ({ pos: c.pos, is: c.right ? AIR : mc(c.block) }))] } },
      then: [{ chest: {} }, sound("entity.player.levelup", [-1.5, 1, 2.5], 3), sound("block.note_block.pling", [-0.5, 1, 1.5], 3)],
    },
    ...shelfRules,
    ...wrongCrates.map((c, i) => jack(c.pos, c.block, i + 1, `crate${i + 1}`)),
  ];
  adventure.meta.description = "The toymaker lifted the roof off his house so you can look in. One toy on the workshop shelf is out of order. The kitchen will show you a recipe, and the pantry holds what it needs. Put it all right and the toy box opens. A toy taken from its proper place jumps back, and it never comes back alone.";
  adventure.blocks = w.toCells();

  const brk = (pos: Vec3, note: string, fires: string[] = []): Step => ({ act: "break", pos, note, fires });
  const right = PANTRY.filter((c) => c.right);
  return {
    adventure,
    world: w,
    solve: [
      brk(T.odd, "the toy out of order", ["shelf"]),
      { act: "pull", pos: T.lever, note: "the kitchen lever", fires: ["oven"] },
      brk(right[0].pos, "the melon"), brk(right[1].pos, "the flour sack"), brk(right[2].pos, "the brown mushroom", ["bake"]),
    ],
    wrong: [
      { name: "take a toy in its right place", steps: [brk([SHELF_X0, 2, -3], "")], fires: ["toy8"] },
      { name: "raid the pantry before the recipe", steps: right.map((c) => brk(c.pos, "")), fires: [] },
      { name: "the wrong crate", steps: [brk(T.odd, ""), { act: "pull", pos: T.lever, note: "" }, brk(wrongCrates[0].pos, ""), ...right.map((c) => brk(c.pos, ""))], fires: ["shelf", "oven", "crate1", "bake"], wins: true },
      { name: "pantry first, then the shelf and the lever", steps: [...right.map((c) => brk(c.pos, "")), brk(T.odd, ""), { act: "pull", pos: T.lever, note: "" }], fires: ["shelf", "oven", "bake"], wins: true },
    ],
  };
}

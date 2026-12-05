import { Vec3 } from "../world";
import { AIR, Level, blocks, hash3, hugeLevel, mc, mob, on, sound, summon } from "./kit";

const WALL = { x0: -7, x1: 6, z0: -8, z1: 4 };
const KEEP = { x0: -4, x1: 3, z0: -7, z1: -3 };
const TOWERS: [number, number][] = [[-7, -8], [6, -8], [-7, 4], [6, 4]];
const TOWER_TOP = 6;

export const HIGHWATCH = {
  horn: [1, 1, 7] as Vec3,
  gate: [[-1, 1, 4], [0, 1, 4], [-1, 2, 4], [0, 2, 4], [-1, 3, 4], [0, 3, 4]] as Vec3[],
  door: [[-1, 1, -3], [0, 1, -3], [-1, 2, -3], [0, 2, -3]] as Vec3[],
  chest: [-1, 1, -5] as Vec3,
  markers: [[-10, -3, -10], [-9, -3, -10], [-10, -3, -9]] as Vec3[],
  flag: [[1, 12, -5], [2, 12, -5], [1, 13, -5], [2, 13, -5], [3, 13, -5]] as Vec3[],
};

export function highwatch(): Level {
  const { adventure, w, set, get, fill } = hugeLevel("The Siege of Highwatch", "grass", 4);
  const H = HIGHWATCH;
  const BEDROCK = mc("bedrock");
  const stone = (x: number, y: number, z: number) => {
    const h = hash3(x, y, z, 71);
    return h < 0.14 ? mc("mossy_stone_bricks") : h < 0.24 ? mc("cracked_stone_bricks") : mc("stone_bricks");
  };

  // ---------- The ground: a worn yard inside, a trodden camp outside ----------
  fill(WALL.x0 + 1, 0, WALL.z0 + 1, WALL.x1 - 1, 0, WALL.z1 - 1, (x, _y, z) => {
    const h = hash3(x, 0, z, 72);
    return h < 0.3 ? mc("cobblestone") : h < 0.42 ? mc("gravel") : h < 0.55 ? mc("coarse_dirt") : null;
  });
  for (let z = WALL.z1 + 1; z <= 9; z++) for (const x of [-1, 0]) set(x, 0, z, mc("dirt_path"));
  for (let x = -10; x <= 9; x++) for (let z = WALL.z1 + 1; z <= 9; z++) if (get(x, 0, z) === mc("grass_block") && hash3(x, 0, z, 73) < 0.25) set(x, 0, z, mc("coarse_dirt"));

  // ---------- The curtain wall, with merlons ----------
  for (let x = WALL.x0; x <= WALL.x1; x++)
    for (let z = WALL.z0; z <= WALL.z1; z++) {
      if (x !== WALL.x0 && x !== WALL.x1 && z !== WALL.z0 && z !== WALL.z1) continue;
      for (let y = 1; y <= 4; y++) set(x, y, z, stone(x, y, z));
      if ((x + z) % 2 === 0) set(x, 5, z, mc("stone_brick_wall"));
    }

  // ---------- The gate: a portcullis of fences under a lintel, flanked by two pillars ----------
  for (const p of H.gate) set(...p, mc("spruce_fence"));
  for (const x of [-2, 1]) for (let y = 1; y <= 6; y++) set(x, y, WALL.z1, mc("polished_andesite"));
  set(-2, 7, WALL.z1, mc("stone_brick_wall")); set(1, 7, WALL.z1, mc("stone_brick_wall"));
  for (const x of [-1, 0]) { set(x, 4, WALL.z1, mc("stone_bricks")); set(x, 5, WALL.z1, mc("stone_brick_slab[type=bottom]")); }

  // ---------- Four towers, each with one archer's nest on top ----------
  for (const [cx, cz] of TOWERS) {
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let z = cz - 1; z <= cz + 1; z++) {
        for (let y = 1; y < TOWER_TOP; y++) set(x, y, z, stone(x, y, z));
        if (x !== cx && z !== cz) set(x, TOWER_TOP, z, mc("stone_brick_wall"));
        else { set(x, TOWER_TOP, z, AIR); set(x, TOWER_TOP + 1, z, AIR); }
      }
  }

  // ---------- The keep: a hall with a barred door, a throne and a flag ----------
  for (let x = KEEP.x0; x <= KEEP.x1; x++)
    for (let z = KEEP.z0; z <= KEEP.z1; z++) {
      const edge = x === KEEP.x0 || x === KEEP.x1 || z === KEEP.z0 || z === KEEP.z1;
      const corner = (x === KEEP.x0 || x === KEEP.x1) && (z === KEEP.z0 || z === KEEP.z1);
      set(x, 0, z, edge ? mc("stone_bricks") : mc("polished_andesite"));
      for (let y = 1; y <= 8; y++) set(x, y, z, edge ? (corner ? mc("polished_andesite") : stone(x, y, z)) : AIR);
      set(x, 9, z, edge ? stone(x, 9, z) : mc("stone_brick_slab[type=top]"));
      if (edge && (x + z) % 2 === 0) set(x, 10, z, mc("stone_brick_wall"));
    }
  for (const p of H.door) set(...p, mc("dark_oak_planks"));
  for (const x of [-6, -5, 4, 5]) for (let y = 1; y <= 4; y++) set(x, y, KEEP.z0, stone(x, y, KEEP.z0));
  for (const x of [-2, 1]) for (const y of [4, 5]) set(x, y, KEEP.z1, AIR);
  for (const z of [-4, -5]) for (const x of [-1, 0]) set(x, 1, z, mc("red_carpet"));
  set(...H.chest, AIR);
  set(-1, 1, -6, mc("dark_oak_stairs[facing=north]")); set(0, 1, -6, mc("dark_oak_stairs[facing=north]"));
  set(-2, 1, -6, mc("dark_oak_planks")); set(1, 1, -6, mc("dark_oak_planks"));
  set(-3, 1, -6, mc("torch")); set(2, 1, -6, mc("torch")); set(-3, 1, -4, mc("torch")); set(2, 1, -4, mc("torch"));
  for (let y = 10; y <= 13; y++) set(0, y, -5, mc("spruce_fence"));
  for (const p of H.flag) set(...p, mc("red_wool"));

  // ---------- The yard: dummies, hay and the garrison's racks ----------
  for (const x of [-4, 3]) { set(x, 1, 2, mc("spruce_fence")); set(x, 2, 2, mc("hay_block[axis=y]")); set(x, 3, 2, mc("pumpkin")); }
  set(4, 1, -1, mc("hay_block[axis=x]")); set(5, 1, -1, mc("hay_block[axis=x]")); set(5, 1, 0, mc("hay_block[axis=z]")); set(5, 2, -1, mc("hay_block[axis=y]"));
  for (const x of [-6, -5]) { set(x, 1, 3, mc("spruce_fence")); set(x, 2, 3, mc("spruce_slab[type=bottom]")); }
  set(-2, 1, 3, mc("torch")); set(1, 1, 3, mc("torch"));

  // ---------- The besiegers' camp outside the gate ----------
  const tent = (x0: number, z0: number, cloth: string) => {
    for (let z = z0; z <= z0 + 2; z++) { set(x0, 1, z, mc(cloth)); set(x0 + 2, 1, z, mc(cloth)); set(x0 + 1, 2, z, mc(cloth)); }
    set(x0 + 1, 1, z0 + 1, mc("brown_carpet")); set(x0 + 1, 1, z0 + 2, mc("brown_carpet"));
  };
  tent(-8, 6, "red_wool");
  tent(5, 6, "white_wool");
  for (const [x, z] of [[-4, 6], [3, 6]] as [number, number][]) {
    for (let y = 1; y <= 3; y++) set(x, y, z, mc("spruce_fence"));
    set(x, 4, z, mc("red_wool")); set(x + (x < 0 ? -1 : 1), 4, z, mc("red_wool"));
  }
  // The war horn: a lever on the path, beside a horn stand.
  set(...H.horn, mc("lever[face=floor,facing=south,powered=false]"));
  set(2, 1, 7, mc("spruce_fence")); set(2, 2, 7, mc("note_block"));
  for (const [x, z] of [[-6, 9], [-5, 9], [6, 9]] as [number, number][]) set(x, 1, z, mc("hay_block[axis=x]"));

  // ---------- Chest, mobs and the waves ----------
  adventure.chest = { pos: H.chest, cover: mc("spruce_planks") };
  adventure.mobs = [mob("sheep", -2.5, 1, 8.5, 1), mob("sheep", 4.5, 1, 8.5, 2), mob("chicken", -9.5, 1, 5.5)];

  const marker = (i: number): [Vec3, string] => [H.markers[i], BEDROCK];
  const isMarker = (i: number) => ({ pos: H.markers[i], is: BEDROCK });
  const zombie = (x: number, y: number, z: number) => summon("zombie", [x, y, z]);
  const skeleton = (x: number, y: number, z: number) => summon("skeleton", [x, y, z]);
  adventure.rules = [
    {
      id: "horn",
      when: { blocks: { cells: [on(H.horn)] } },
      then: [
        blocks([marker(0), ...H.gate.map((p) => [p, AIR] as [Vec3, string])]),
        sound("block.note_block.pling", [1.5, 2, 7.5], 3), sound("block.piston.extend", [-0.5, 2, 4.5], 3), sound("entity.zombie.ambient", [-0.5, 1, 0.5], 3),
        zombie(-4.5, 1, 0.5), zombie(3.5, 1, 0.5), zombie(-2.5, 1, -1.5), zombie(1.5, 1, -1.5),
      ],
    },
    {
      id: "towers",
      when: { blocks: { cells: [isMarker(0)] }, mobsCleared: true },
      then: [
        blocks([marker(1)]),
        sound("entity.zombie.ambient", [-0.5, 2, 0.5], 3), sound("block.piston.extend", [-0.5, 2, 0.5], 2),
        ...TOWERS.map(([cx, cz]) => skeleton(cx + 0.5, TOWER_TOP, cz + 0.5)),
        zombie(-5.5, 1, -5.5), zombie(4.5, 1, -5.5),
      ],
    },
    {
      id: "keep",
      when: { blocks: { cells: [isMarker(1)] }, mobsCleared: true },
      then: [
        blocks([marker(2), ...H.door.map((p) => [p, AIR] as [Vec3, string])]),
        sound("entity.generic.explode", [-0.5, 2, -2.5], 2), sound("entity.zombie.ambient", [-0.5, 2, -4.5], 3),
        zombie(-2.5, 1, -4.5), zombie(2.5, 1, -4.5), zombie(-1.5, 1, -3.5), skeleton(1.5, 1, -3.5), skeleton(-1.5, 1, -4.5),
      ],
    },
    {
      id: "victory",
      when: { blocks: { cells: [isMarker(2)] }, mobsCleared: true },
      then: [
        { chest: {} },
        blocks(H.flag.map((p) => [p, mc("blue_wool")] as [Vec3, string])),
        sound("entity.player.levelup", [-0.5, 2, -4.5], 3), sound("block.note_block.pling", [-0.5, 2, -4.5], 3),
      ],
    },
  ];
  adventure.meta.description = "Highwatch fell to the night a hundred years ago, and the night never left. Sound the war horn on the path and the fort answers: first the yard, then the archers on the four towers, last of all the keep. Each wave comes when the last one is gone. When Highwatch is quiet at last its flag turns blue, and the war chest waits by the throne.";
  adventure.blocks = w.toCells();

  const kill = (note: string, fires: string[]) => ({ act: "kill" as const, pos: [0, 1, 0] as Vec3, note, fires });
  return {
    adventure,
    world: w,
    reach: adventure.rules.flatMap((r) => r.then).flatMap((a) => ("summon" in a ? [a.summon.pos] : [])).flatMap(([x, y, z]) => [0, 1].map((dy) => ({ pos: [Math.floor(x), Math.floor(y) + dy, Math.floor(z)] as Vec3, note: `a monster's ${dy ? "head" : "feet"}` }))),
    solve: [
      { act: "pull", pos: H.horn, note: "the war horn", fires: ["horn"] },
      kill("the yard", ["towers"]),
      kill("the towers", ["keep"]),
      kill("the keep", ["victory"]),
    ],
    wrong: [
      { name: "sound the horn and walk away", steps: [{ act: "pull", pos: H.horn, note: "" }], fires: ["horn"] },
      { name: "clear the yard only", steps: [{ act: "pull", pos: H.horn, note: "" }, kill("", [])], fires: ["horn", "towers"] },
      { name: "break into the keep first", steps: [{ act: "break", pos: H.door[0], note: "" }, { act: "break", pos: H.door[2], note: "" }], fires: [] },
      { name: "break in, then the whole siege", steps: [{ act: "break", pos: H.door[0], note: "" }, { act: "pull", pos: H.horn, note: "" }, kill("", []), kill("", []), kill("", [])], fires: ["horn", "towers", "keep", "victory"], wins: true },
    ],
  };
}

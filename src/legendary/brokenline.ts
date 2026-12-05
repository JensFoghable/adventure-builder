import { Vec3 } from "../world";
import { AIR, H0, H1, Level, RailKind, Step, blocks, hash3, hugeLevel, layTrack, mc, mob, on, sound, summon } from "./kit";

const TY = -3;
const FLOOR = TY - 1;

function line(points: [number, number][]): [number, number][] {
  const out: [number, number][] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    let [x, z] = points[i];
    const [x1, z1] = points[i + 1];
    while (x !== x1 || z !== z1) { x += Math.sign(x1 - x); z += Math.sign(z1 - z); out.push([x, z]); }
  }
  return out;
}

const TRACK = line([[-5, -5], [4, -5], [4, 0], [-4, 0], [-4, 4], [3, 4]]);
const GAPS: [number, number][] = [[0, -5], [4, -2], [-4, 0], [0, 4]];
const WALKS: [number, number][] = [
  ...Array.from({ length: 11 }, (_, i) => [i - 5, -6] as [number, number]),
  ...Array.from({ length: 6 }, (_, i) => [5, i - 5] as [number, number]),
  ...Array.from({ length: 8 }, (_, i) => [i - 4, -1] as [number, number]),
  ...Array.from({ length: 5 }, (_, i) => [-5, i] as [number, number]),
  ...Array.from({ length: 10 }, (_, i) => [i - 5, 5] as [number, number]),
];

export const BROKEN = {
  lever: [-3, TY, -6] as Vec3,
  launcher: [-5, TY, -6] as Vec3,
  end: [3, TY, 4] as Vec3,
  chest: [4, TY, 5] as Vec3,
  shed: [[-2, 1, -3], [-1, 1, -3]] as Vec3[],
  rockfall: [-6, TY, 3] as Vec3,
  cave: [0, TY, 2] as Vec3,
  den: [1, TY, -3] as Vec3,
};

export function brokenLine(): Level {
  const { adventure, w, set, get } = hugeLevel("The Broken Line", "grass", 10);
  const B = BROKEN;
  const key = (x: number, z: number) => `${x},${z}`;
  const gap = new Set(GAPS.map(([x, z]) => key(x, z)));

  // ---------- Rock under the meadow ----------
  for (let x = H0 - 1; x <= H1 + 1; x++)
    for (let z = H0 - 1; z <= H1 + 1; z++)
      for (let y = -9; y <= -2; y++) {
        const h = hash3(x, y, z, 51);
        set(x, y, z, y >= -2 ? mc("dirt") : h < 0.12 ? mc("andesite") : h < 0.2 ? mc("cobblestone") : mc("stone"));
      }

  // ---------- The ravine: the track and a ledge beside it, open to the sky ----------
  for (const [x, z] of [...TRACK, ...WALKS]) {
    for (let y = TY; y <= 0; y++) set(x, y, z, AIR);
    set(x, FLOOR, z, hash3(x, 0, z, 52) < 0.3 ? mc("gravel") : mc("stone"));
  }
  // Ragged rims, so the ravine reads as rock and not a trench.
  for (const [x, z] of WALKS)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
      const nx = x + dx, nz = z + dz;
      if (nx < H0 || nx > H1 || nz < H0 || nz > H1 || get(nx, 0, nz) === AIR || (nz === -2 && nx >= -3)) continue;
      if (hash3(nx, 0, nz, 53) < 0.35) set(nx, 0, nz, AIR);
    }
  set(-6, TY, -5, mc("cobblestone"));
  layTrack(set, TY, TRACK.filter(([x, z]) => !gap.has(key(x, z))).map(([x, z], i, all) => [x, z, (i === 0 ? "powered_rail" : i === all.length - 1 ? "detector_rail" : "rail") as RailKind]));
  for (const [x, z] of GAPS) set(x, FLOOR, z, mc("stone"));
  // The end of the line: a buffer and a stone dock for the chest.
  set(4, TY, 4, mc("chiseled_stone_bricks"));
  for (const [x, z] of [[5, 4], [5, 5]] as [number, number][]) for (let y = TY; y <= 0; y++) set(x, y, z, y === 0 ? mc("stone_brick_slab[type=bottom]") : mc("stone_bricks"));
  set(4, FLOOR, 5, mc("stone_bricks"));

  // ---------- The station on the north-west ----------
  set(...B.lever, mc("lever[face=floor,facing=south,powered=false]"));
  for (const [x, z] of [[-6, -6], [-6, -4]] as [number, number][]) for (let y = TY; y <= 2; y++) set(x, y, z, mc("spruce_log[axis=y]"));
  for (let z = -6; z <= -4; z++) set(-6, 3, z, mc("spruce_slab[type=bottom]"));
  set(-6, 1, -5, mc("spruce_planks")); set(-6, 2, -5, mc("spruce_planks"));

  // ---------- Spare rails ----------
  // 1. Two in the lean-to shed on the north island.
  for (let x = -3; x <= 0; x++) for (let z = -4; z <= -2; z++) set(x, 0, z, mc("oak_planks"));
  for (let x = -3; x <= 0; x++) { set(x, 1, -4, mc("oak_planks")); set(x, 2, -4, mc("oak_planks")); set(x, 3, -4, mc("oak_slab[type=bottom]")); }
  for (const x of [-3, 0]) { set(x, 1, -3, mc("oak_fence")); set(x, 2, -3, mc("oak_fence")); set(x, 3, -3, mc("oak_slab[type=bottom]")); }
  for (const p of B.shed) set(...p, mc("rail[shape=east_west]"));
  set(-3, 1, -2, mc("hay_block[axis=x]"));
  // 2. Under a rockfall in a niche of the west wall.
  set(...B.rockfall, mc("rail[shape=north_south]"));
  set(-6, TY + 1, 3, mc("gravel")); set(-6, TY + 2, 3, mc("gravel"));
  set(-6, TY, 2, mc("cobblestone")); set(-6, TY, 4, mc("cobblestone"));
  set(-5, TY, 3, mc("gravel")); set(-5, TY, 4, mc("cobblestone"));
  // 3. In a hidden cave in the south island, seen through a crack in the ravine wall.
  for (let x = -2; x <= 2; x++) { set(x, TY, 2, AIR); set(x, TY + 1, 2, AIR); set(x, FLOOR, 2, mc("stone")); }
  set(...B.cave, mc("rail[shape=east_west]"));
  set(-2, TY + 1, 2, mc("wall_torch[facing=east]"));
  set(2, TY + 1, 2, mc("cobweb"));
  set(2, TY + 1, 3, AIR);
  set(2, TY, 2, mc("bone_block[axis=y]"));
  // 4. In the den under the north island; the bones on top warn of it.
  for (let x = 0; x <= 2; x++) { set(x, TY, -3, AIR); set(x, TY + 1, -3, AIR); set(x, FLOOR, -3, mc("stone")); }
  set(...B.den, mc("rail[shape=east_west]"));
  set(2, TY, -3, mc("bone_block[axis=x]"));
  set(2, 1, -3, mc("bone_block[axis=y]"));
  set(1, 1, -2, mc("cobweb"));

  // ---------- Around the claim ----------
  // A water tower on the west deck for the old engines.
  for (const [x, z] of [[-10, -2], [-8, -2], [-10, 0], [-8, 0]] as [number, number][]) for (let y = 1; y <= 4; y++) set(x, y, z, mc("spruce_log[axis=y]"));
  for (let x = -10; x <= -8; x++) for (let z = -2; z <= 0; z++) { set(x, 5, z, mc("spruce_planks")); if (x !== -9 || z !== -1) { set(x, 6, z, mc("spruce_planks")); set(x, 7, z, mc("spruce_planks")); } }
  set(-9, 6, -1, mc("water")); set(-9, 7, -1, mc("water"));
  for (let x = -10; x <= -8; x++) for (let z = -2; z <= 0; z++) set(x, 8, z, mc("spruce_slab[type=bottom]"));
  // The vault house over the end of the line, on the south-east deck.
  for (let x = 6; x <= 9; x++)
    for (let z = 3; z <= 7; z++) {
      const wall = x === 9 || z === 3 || z === 7;
      for (let y = 1; y <= 4; y++) if (wall) set(x, y, z, (x === 9 || x === 6) && (z === 3 || z === 7) ? mc("chiseled_stone_bricks") : hash3(x, y, z, 54) < 0.3 ? mc("cracked_stone_bricks") : mc("stone_bricks"));
      set(x, 5, z, mc("stone_brick_slab[type=bottom]"));
    }
  // Sleepers stacked by the shed, and a broken cart wheel of logs.
  set(-5, 1, -3, mc("spruce_slab[type=bottom]")); set(-5, 1, -2, mc("spruce_slab[type=bottom]"));
  set(2, 1, 2, mc("dark_oak_log[axis=x]")); set(3, 1, 2, mc("dark_oak_log[axis=x]"));

  // ---------- Mobs: only in closed caves, because anything loose falls into the ravine and stops the cart ----------
  adventure.chest = { pos: B.chest, cover: mc("chiseled_stone_bricks") };
  adventure.mobs = [
    { id: mc("minecart"), pos: [-4.5, TY, -4.5], yaw: 270 },
    mob("zombie", 0.5, TY, -2.5, 1), mob("zombie", -0.5, TY, 2.5, 3),
  ];

  // ---------- Triggers ----------
  const center = (p: Vec3): Vec3 => [p[0] + 0.5, p[1] + 1, p[2] + 0.5];
  adventure.rules = [
    {
      id: "go",
      when: { blocks: { cells: [on(B.lever), ...GAPS.map(([x, z]) => ({ pos: [x, TY, z] as Vec3, is: mc("rail") }))] } },
      then: [blocks([[B.launcher, mc("redstone_torch")]]), sound("block.piston.extend", center(B.launcher), 3)],
    },
    {
      id: "home",
      when: { blocks: { cells: [{ pos: B.end, is: mc("detector_rail[powered=true]") }] } },
      then: [{ chest: {} }, sound("entity.player.levelup", center(B.end), 3), sound("block.note_block.pling", center(B.end), 3)],
    },
    {
      id: "den",
      when: { blocks: { cells: [{ pos: B.den, is: AIR }] } },
      then: [sound("entity.zombie.ambient", center(B.den), 3), sound("entity.creeper.primed", center(B.den), 2), summon("skeleton", [1.5, TY, -2.5]), summon("zombie", [0.5, TY, -2.5])],
    },
  ];
  adventure.meta.description = "The old mine line through the ravine is broken in four places, and its spare rails lie scattered around the claim: in the shed, under a rockfall, in a cave you can only spot through a crack, and one in a den that is not empty. Mine them, lay them in the gaps, then pull the lever at the station to send the pig down the line to the vault.";
  adventure.blocks = w.toCells();

  const brk = (p: Vec3, note: string, fires: string[] = []): Step => ({ act: "break", pos: p, note, fires });
  const put = (x: number, z: number, note: string, fires: string[] = []): Step => ({ act: "place", pos: [x, TY, z], block: mc("rail"), note, fires });
  const spare = TRACK.length - GAPS.length - 2 + 5;
  return {
    adventure,
    world: w,
    allow: { "minecraft:rail": spare, "minecraft:powered_rail": 1, "minecraft:detector_rail": 1 },
    solve: [
      brk(B.shed[0], "shed rail"), brk(B.shed[1], "second shed rail"),
      brk([-5, TY, 3], "gravel at the rockfall"), brk([-6, TY + 2, 3], "top of the rockfall"), brk([-6, TY + 1, 3], "rockfall over the rail"), brk(B.rockfall, "rail under the rockfall"),
      put(0, -5, "first gap"), put(4, -2, "second gap"), put(-4, 0, "corner gap"),
      brk([1, 0, 2], "grass over the cave"), brk([1, -1, 2], "dirt over the cave"),
      brk(B.cave, "cave rail"),
      put(0, 4, "last gap"),
      { act: "pull", pos: B.lever, note: "station lever", fires: ["go"] },
      { act: "cart", pos: B.end, note: "the cart reaches the vault", fires: ["home"], stays: true },
    ],
    wrong: [
      { name: "pull the lever with the line still broken", steps: [{ act: "pull", pos: B.lever, note: "" }], fires: [] },
      { name: "three gaps fixed, then the lever", steps: [brk(B.shed[0], ""), brk(B.shed[1], ""), brk([-5, TY, 3], ""), brk([-6, TY + 2, 3], ""), brk([-6, TY + 1, 3], ""), brk(B.rockfall, ""), put(0, -5, ""), put(4, -2, ""), put(-4, 0, ""), { act: "pull", pos: B.lever, note: "" }], fires: [] },
      { name: "take the den's rail", steps: [brk([1, 0, -3], ""), brk([1, -1, -3], ""), brk(B.den, "")], fires: ["den"] },
    ],
  };
}

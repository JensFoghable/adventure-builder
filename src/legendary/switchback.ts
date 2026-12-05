import { Vec3, Action, Rule } from "../world";
import { AIR, H0, H1, Level, RailKind, blocks, hugeLevel, layTrack, mc, mob, on, sound, summon, hash3 } from "./kit";

const TY = -5;
const FLOOR = TY - 1;

export const SWITCHBACK = {
  launch: [-6, TY, 1] as Vec3,
  j1: [0, TY, 0] as Vec3,
  j2: [-1, TY, -4] as Vec3,
  j3: [-1, TY, 4] as Vec3,
  vault: [-5, TY, -3] as Vec3,
  den: [4, TY, -3] as Vec3,
  rockfall: [-5, TY, 3] as Vec3,
  nest: [4, TY, 3] as Vec3,
  chest: [-5, TY, -4] as Vec3,
};

const TRACK: [number, number, RailKind][] = [
  [-6, 0, "powered_rail"], [-5, 0, "rail"], [-4, 0, "rail"], [-3, 0, "rail"], [-2, 0, "rail"], [-1, 0, "rail"],
  [-1, -1, "rail"], [-1, -2, "rail"], [-1, -3, "rail"],
  [0, -3, "rail"], [1, -3, "rail"], [2, -3, "rail"], [3, -3, "rail"], [4, -3, "detector_rail"], [5, -3, "rail"], [6, -3, "powered_rail"],
  [-2, -3, "rail"], [-3, -3, "rail"], [-4, -3, "rail"], [-5, -3, "detector_rail"],
  [-1, 1, "rail"], [-1, 2, "rail"], [-1, 3, "rail"],
  [-2, 3, "rail"], [-3, 3, "rail"], [-4, 3, "rail"], [-5, 3, "detector_rail"], [-6, 3, "rail"], [-7, 3, "powered_rail"],
  [0, 3, "rail"], [1, 3, "rail"], [2, 3, "rail"], [3, 3, "rail"], [4, 3, "detector_rail"], [5, 3, "rail"], [6, 3, "powered_rail"],
];

const ENDS = {
  den: { brake: [6, TY, -3] as Vec3, torch: [6, TY, -2] as Vec3, buffer: [7, TY, -3] as Vec3 },
  rockfall: { brake: [-7, TY, 3] as Vec3, torch: [-7, TY, 4] as Vec3, buffer: [-8, TY, 3] as Vec3 },
  nest: { brake: [6, TY, 3] as Vec3, torch: [6, TY, 4] as Vec3, buffer: [7, TY, 3] as Vec3 },
};

const PILLARS: [number, number][] = [[3, 0], [1, -5], [-4, 5], [3, 5]];
const LEVER = (facing: string, powered = false) => mc(`lever[face=floor,facing=${facing},powered=${powered}]`);

export function switchbackMine(): Level {
  const { adventure, w, set } = hugeLevel("The Switchback Mine", "grass", 10);
  const S = SWITCHBACK;
  const inHole = (x: number, z: number) => x >= H0 && x <= H1 && z >= H0 && z <= H1;

  // ---------- The mine under the meadow ----------
  for (let x = H0; x <= H1; x++)
    for (let z = H0; z <= H1; z++) {
      const h = hash3(x, 0, z, 7);
      set(x, 0, z, mc("grass_block"));
      set(x, -1, z, mc("dirt"));
      for (let y = TY; y <= -2; y++) set(x, y, z, AIR);
      set(x, FLOOR, z, h < 0.12 ? mc("gravel") : h < 0.24 ? mc("coarse_dirt") : h < 0.32 ? mc("mossy_cobblestone") : mc("stone"));
    }
  // The cave walls around the mine, under the deck.
  for (let x = H0 - 1; x <= H1 + 1; x++)
    for (let z = H0 - 1; z <= H1 + 1; z++) {
      if (inHole(x, z)) continue;
      for (let y = TY; y <= -2; y++) {
        const h = hash3(x, y, z, 11);
        set(x, y, z, h < 0.25 ? mc("cobblestone") : h < 0.4 ? mc("mossy_cobblestone") : h < 0.5 ? mc("gravel") : mc("stone"));
      }
    }
  // The station cutting: the one place the mine is open to the sky.
  for (let x = -6; x <= -5; x++) for (let z = -1; z <= 1; z++) { set(x, 0, z, AIR); set(x, -1, z, AIR); }
  for (const [x, z] of [[-6, -2], [-6, 2], [-4, -2], [-4, 2]] as [number, number][]) {
    set(x, 1, z, mc("spruce_log[axis=y]"));
    set(x, 2, z, mc("spruce_log[axis=y]"));
  }
  for (let x = -6; x <= -4; x++) { set(x, 3, -2, mc("spruce_log[axis=x]")); set(x, 3, 2, mc("spruce_log[axis=x]")); }
  for (let z = -1; z <= 1; z++) { set(-6, 3, z, mc("spruce_log[axis=z]")); set(-4, 3, z, mc("spruce_log[axis=z]")); }

  // A railing round the cutting, so nothing on the meadow falls onto the cart.
  for (const [x, z] of [[-5, -2], [-5, 2], [-4, -1], [-4, 0], [-4, 1], [-7, -1], [-7, 0], [-7, 1]] as [number, number][]) set(x, 1, z, mc("spruce_fence"));

  // Rock pillars holding up the roof, with torches.
  for (const [x, z] of PILLARS) {
    for (let y = TY; y <= -2; y++) set(x, y, z, y === -2 ? mc("spruce_planks") : hash3(x, y, z, 3) < 0.4 ? mc("mossy_cobblestone") : mc("cobblestone"));
  }
  set(4, -3, 0, mc("wall_torch[facing=east]"));
  set(1, -3, -4, mc("wall_torch[facing=south]"));
  set(-4, -3, 4, mc("wall_torch[facing=north]"));
  set(3, -3, 4, mc("wall_torch[facing=north]"));
  set(-6, -3, -1, mc("wall_torch[facing=east]"));

  // ---------- The tunnels the wrong ends run into, under the deck ----------
  for (const [x, z] of TRACK) if (!inHole(x, z)) { set(x, TY, z, AIR); set(x, TY + 1, z, AIR); }
  for (const e of Object.values(ENDS)) { set(...e.torch, AIR); set(...e.buffer, mc("cobblestone")); }
  set(-7, TY, 0, mc("cobblestone"));
  layTrack(set, TY, TRACK);

  // ---------- The vault, north-west ----------
  for (let x = -6; x <= -4; x++) for (let z = -5; z <= -2; z++) set(x, FLOOR, z, (x + z) & 1 ? mc("stone_bricks") : mc("chiseled_stone_bricks"));
  set(-6, TY, -3, mc("chiseled_stone_bricks"));
  for (const z of [-5, -2]) for (let y = TY; y <= -2; y++) set(-6, y, z, mc("stone_bricks"));
  set(-6, -2, -4, mc("stone_bricks")); set(-6, -2, -3, mc("stone_bricks"));
  set(S.chest[0], S.chest[1], S.chest[2], AIR);

  // The monster den (east, north row), the rockfall (west, south row) and the nest (east, south row).
  for (const [x, z] of [[5, -5], [5, -4], [4, -5]] as [number, number][]) set(x, TY, z, mc("cobweb"));
  set(5, FLOOR, -2, mc("bone_block[axis=y]"));
  for (const [x, z] of [[-6, 4], [-6, 5], [-5, 5]] as [number, number][]) set(x, TY, z, mc("gravel"));
  set(-6, TY + 1, 5, mc("gravel"));
  for (const [x, z] of [[5, 4], [5, 5], [4, 5]] as [number, number][]) set(x, TY, z, mc("cobweb"));

  // ---------- The levers ----------
  set(...S.launch, LEVER("south"));
  set(...S.j1, LEVER("east"));
  set(...S.j2, LEVER("north"));
  set(...S.j3, LEVER("south"));
  // Signal posts on the meadow above the three switch levers.
  for (const p of [S.j1, S.j2, S.j3]) { set(p[0], 1, p[2], mc("spruce_fence")); set(p[0], 2, p[2], mc("yellow_wool")); }

  // ---------- The track map on the north deck: north is up ----------
  const vaultCell = (x: number, z: number) => x === S.vault[0] && z === S.vault[2];
  const wrongCell = (x: number, z: number) => [S.den, S.rockfall, S.nest].some((p) => p[0] === x && p[2] === z);
  const junction = (x: number, z: number) => (x === -1 && (z === 0 || z === -3 || z === 3));
  for (let x = -8; x <= 7; x++)
    for (let y = 1; y <= 7; y++) {
      const z = 4 - y;
      const t = TRACK.find(([a, b]) => a === x && b === z);
      let s = "white_wool";
      if (vaultCell(x, z)) s = "yellow_wool";
      else if (wrongCell(x, z)) s = "red_wool";
      else if (x === -6 && z === 0) s = "blue_wool";
      else if (junction(x, z)) s = "light_gray_wool";
      else if (t) s = "black_wool";
      set(x, y, -9, mc(s));
    }
  for (let y = 1; y <= 8; y++) { set(-9, y, -9, mc("spruce_log[axis=y]")); set(8, y, -9, mc("spruce_log[axis=y]")); }
  for (let x = -8; x <= 7; x++) set(x, 8, -9, mc("spruce_planks"));
  for (let x = -9; x <= 8; x++) set(x, 9, -9, mc("spruce_slab[type=bottom]"));

  // ---------- The station house on the west deck ----------
  for (let x = -10; x <= -7; x++)
    for (let z = -4; z <= 4; z++) {
      const edge = x === -10 || z === -4 || z === 4;
      const corner = (x === -10 || x === -7) && (z === -4 || z === 4);
      for (let y = 1; y <= 3; y++) {
        if (corner) set(x, y, z, mc("spruce_log[axis=y]"));
        else if (edge) set(x, y, z, y === 2 && (z === 0 || x === -10 && Math.abs(z) === 2) ? mc("glass_pane[east=false,west=false,north=true,south=true]") : mc("spruce_planks"));
      }
      set(x, 4, z, (x + z) & 1 ? mc("dark_oak_planks") : mc("spruce_planks"));
    }
  for (const z of [-4, 4]) for (let x = -10; x <= -7; x++) if (x === -9 || x === -8) set(x, 2, z, mc("glass_pane[east=true,west=true,north=false,south=false]"));
  set(-9, 1, -3, mc("hay_block[axis=x]"));
  set(-9, 1, 3, mc("hay_block[axis=z]"));
  set(-10, 2, 0, mc("spruce_planks"));

  // ---------- The headframe over the old shaft, north-east ----------
  for (const [x, z] of [[6, -10], [9, -10], [6, -7], [9, -7]] as [number, number][]) for (let y = 1; y <= 7; y++) set(x, y, z, mc("spruce_log[axis=y]"));
  for (let x = 6; x <= 9; x++) { set(x, 8, -10, mc("spruce_planks")); set(x, 8, -7, mc("spruce_planks")); }
  for (let z = -9; z <= -8; z++) { set(6, 8, z, mc("spruce_planks")); set(9, 8, z, mc("spruce_planks")); }
  for (const [dy, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as [number, number][]) set(7, 10 + dy, -8 + dz, mc("dark_oak_planks"));
  set(7, 9, -9, mc("spruce_fence"));
  set(7, 9, -7, mc("spruce_fence"));
  for (let x = 7; x <= 8; x++) for (let z = -9; z <= -8; z++) set(x, 1, z, mc("cobblestone"));

  // ---------- The miner's hut, south-east ----------
  for (let x = 6; x <= 9; x++)
    for (let z = 6; z <= 9; z++) {
      const edge = x === 6 || x === 9 || z === 6 || z === 9;
      for (let y = 1; y <= 2; y++) if (edge) set(x, y, z, (x === 6 || x === 9) && (z === 6 || z === 9) ? mc("oak_log[axis=y]") : x === 6 && z === 7 ? AIR : mc("oak_planks"));
      set(x, 3, z, mc("spruce_planks"));
    }
  set(6, 1, 7, mc("oak_door[facing=west,half=lower,hinge=left,open=false]"));
  set(6, 2, 7, mc("oak_door[facing=west,half=upper,hinge=left,open=false]"));

  // ---------- A log pile and an old cart on rails, south-west ----------
  for (let x = -10; x <= -8; x++) { set(x, 1, 8, mc("oak_log[axis=x]")); set(x, 1, 9, mc("oak_log[axis=x]")); }
  set(-9, 2, 9, mc("oak_log[axis=x]"));

  // ---------- Mobs ----------
  adventure.chest = { pos: S.chest, cover: mc("chiseled_stone_bricks") };
  adventure.mobs = [
    { id: mc("minecart"), pos: [-5.5, TY, 0.5], yaw: 0 },
    mob("zombie", 2.5, 1, -1.5, 1), mob("skeleton", -2.5, 1, -2.5, 3),
  ];

  // ---------- Triggers ----------
  const torch = (p: Vec3): Action => blocks([[p, mc("redstone_torch")]]);
  const wrong = (id: string, det: Vec3, end: { torch: Vec3 }, spawns: [string, Vec3][]): Rule => ({
    id,
    when: { blocks: { cells: [{ pos: det, is: mc("detector_rail[powered=true]") }], min: 1, latch: true } },
    then: [torch(end.torch), sound("entity.creeper.primed", [det[0] + 0.5, TY + 1, det[2] + 0.5], 2), sound("entity.zombie.ambient", [det[0] + 0.5, TY + 1, det[2] + 0.5], 3), ...spawns.map(([e, p]) => summon(e, p))],
  });
  const launches: Rule[] = [];
  for (let n = 1; n <= 8; n++)
    launches.push({ id: `launch${n}`, when: { blocks: { cells: [on(S.launch)] } }, then: [blocks([[S.launch, LEVER("south")]]), sound("block.piston.extend", [-5.5, TY + 1, 0.5], 2)] });
  adventure.rules = [
    {
      id: "vault",
      when: { blocks: { cells: [{ pos: S.vault, is: mc("detector_rail[powered=true]") }] } },
      then: [{ chest: {} }, sound("entity.player.levelup", [-4.5, TY + 1, -3.5], 3), sound("block.note_block.pling", [-4.5, TY + 1, -3.5], 3)],
    },
    wrong("den", S.den, ENDS.den, [["zombie", [3.5, 1, -3.5]], ["zombie", [2.5, 1, -4.5]], ["zombie", [4.5, 1, -1.5]]]),
    wrong("rockfall", S.rockfall, ENDS.rockfall, [["skeleton", [-4.5, 1, 3.5]], ["skeleton", [-2.5, 1, 2.5]], ["zombie", [-2.5, 1, 4.5]]]),
    wrong("nest", S.nest, ENDS.nest, [["zombie", [4.5, 1, 4.5]], ["skeleton", [1.5, 1, 2.5]], ["zombie", [3.5, 1, 1.5]]]),
    ...launches,
  ];
  adventure.meta.description = "A pig waits in a minecart at the station below the meadow. The board on the north edge maps the track: send the cart to the yellow end, the vault. Dig down at the yellow signal posts to reach the switch levers, and watch the rails turn as you pull them. A wrong end wakes what lives down there, and the cart rolls back to try again.";
  adventure.blocks = w.toCells();

  const brk = (p: Vec3, note: string) => ({ act: "break" as const, pos: p, note });
  const dig = (p: Vec3, name: string) => [brk([p[0], 2, p[2]], `${name} flag`), brk([p[0], 1, p[2]], `${name} post`), brk([p[0], 0, p[2]], `grass over ${name}`), brk([p[0], -1, p[2]], `dirt over ${name}`)];
  const pull = (p: Vec3, note: string, fires: string[] = []) => ({ act: "pull" as const, pos: p, note, fires });
  const cart = (p: Vec3, note: string, fires: string[], stays = false) => ({ act: "cart" as const, pos: p, note, fires, stays });
  const rails = TRACK.filter(([, , k]) => k === "rail").length;
  return {
    adventure,
    world: w,
    allow: { "minecraft:rail": rails, "minecraft:powered_rail": 4, "minecraft:detector_rail": 4 },
    solve: [
      ...dig(S.j1, "first switch"), pull(S.j1, "first switch"),
      ...dig(S.j2, "north switch"), pull(S.j2, "north switch"),
      pull(S.launch, "launch lever", ["launch1"]),
      brk([S.chest[0], 0, S.chest[2]], "grass over the vault"), brk([S.chest[0], -1, S.chest[2]], "dirt over the vault"),
      cart(S.vault, "cart reaches the vault", ["vault"], true),
    ],
    wrong: [
      { name: "launch with the switches as they are", steps: [pull(S.launch, ""), cart(S.nest, "", [])], fires: ["launch1", "nest"] },
      { name: "only the first switch", steps: [pull(S.j1, ""), pull(S.launch, ""), cart(S.den, "", [])], fires: ["launch1", "den"] },
      { name: "the south switch", steps: [pull(S.j3, ""), pull(S.launch, ""), cart(S.rockfall, "", [])], fires: ["launch1", "rockfall"] },
      { name: "two wrong tries, the cart comes back each time", steps: [pull(S.launch, ""), cart(S.nest, "", []), pull(S.j1, ""), pull(S.launch, ""), cart(S.den, "", [])], fires: ["launch1", "nest", "launch2", "den"] },
    ],
  };
}

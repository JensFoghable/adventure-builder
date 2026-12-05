import { Vec3, Action } from "../world";
import { AIR, CAVE, H0, H1, LO, HI, Level, blocks, gone, holds, hugeLevel, mc, mob, off, on, ring, sound, summon } from "./kit";

const LIT: [number, number][] = [[0, 0], [2, 0], [1, 1], [2, 2]];
const COLOR_OF: Record<string, string> = { "0,0": "green_wool", "2,0": "red_wool", "2,2": "cyan_wool" };

export const STARFALL = {
  lever: (c: number, r: number): Vec3 => [-2 + c, 2, -9 + r],
  socket: (c: number, r: number): Vec3 => [-2 + c, 1, -9 + r],
  gems: {
    red: [-4, -7, -2] as Vec3,
    yellow: [-4, -7, 1] as Vec3,
    pink: [3, -7, -2] as Vec3,
    cyan: [3, -7, 1] as Vec3,
    orange: [-2, -7, 3] as Vec3,
    green: [1, -7, 3] as Vec3,
  },
  chest: [-1, -7, -4] as Vec3,
  marker: [-5, -10, 0] as Vec3,
};

const GEM_BLOCK: Record<string, string> = { red: "red_wool", yellow: "yellow_wool", pink: "pink_concrete", cyan: "cyan_wool", orange: "orange_wool", green: "green_wool" };
const RIGHT = ["red", "cyan", "green"] as const;
const DECOY = ["yellow", "pink", "orange"] as const;

export function starfallObservatory(): Level {
  const { adventure, w, set } = hugeLevel("Starfall Observatory", "snow");
  const S = STARFALL;

  // ---------- The well: rim, ledge, glass lens, chamber, gallery, star chart ----------
  for (let x = H0; x <= H1; x++)
    for (let z = H0; z <= H1; z++) {
      const d = ring(x, z);
      const corner = (dd: number) => (x === H0 + dd || x === H1 - dd) && (z === H0 + dd || z === H1 - dd);
      const along = x === H0 + d || x === H1 - d ? z : x;
      for (let y = -12; y <= 0; y++) {
        if (d === 0) {
          if (y === 0) set(x, y, z, corner(0) ? mc("yellow_wool") : mc("polished_diorite"));
          else if (y === -1) set(x, y, z, mc("blue_wool"));
          else if (y === -2) set(x, y, z, mc("polished_diorite"));
        } else if (d === 1) {
          if (y >= -2) set(x, y, z, AIR);
          else if (y === -3) set(x, y, z, corner(1) ? mc("yellow_wool") : mc("polished_diorite"));
          else if (y === -4) set(x, y, z, mc("chiseled_stone_bricks"));
          else if (y >= -7) set(x, y, z, corner(1) || along === -3 || along === 2 ? mc("polished_diorite") : mc("blue_wool"));
          else if (y === -8) set(x, y, z, mc("polished_diorite"));
        } else if (d === 2) {
          if (y >= -2) set(x, y, z, AIR);
          else if (y === -3) set(x, y, z, mc("glass"));
          else if (y >= -7) set(x, y, z, AIR);
          else if (y === -8) set(x, y, z, corner(2) ? mc("yellow_wool") : mc("blue_wool"));
          else if (y === -9) set(x, y, z, mc("chiseled_stone_bricks"));
          else if (y === -10) set(x, y, z, mc("blue_wool"));
        } else {
          if (y > -10) set(x, y, z, AIR);
          else if (y === -10) {
            const c = Math.floor((x + 3) / 2), r = Math.floor((z + 3) / 2);
            set(x, y, z, LIT.some(([a, b]) => a === c && b === r) ? mc("white_wool") : mc("black_concrete"));
          }
        }
      }
    }
  // Blue pillars with pale caps in the four gallery corners; the caps light up when the orrery is solved.
  for (const [x, z] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) {
    for (let y = -7; y <= -5; y++) set(x, y, z, mc("blue_wool"));
    set(x, -4, z, mc("white_concrete"));
  }
  // The six planet gems on white sockets, and the chest plinth.
  for (const [name, p] of Object.entries(S.gems)) {
    set(p[0], -8, p[2], mc("white_concrete"));
    set(p[0], p[1], p[2], mc(GEM_BLOCK[name]));
  }
  set(S.chest[0], -8, S.chest[2], mc("white_concrete"));
  set(S.chest[0], S.chest[1], S.chest[2], AIR);

  // ---------- The star console on the north deck ----------
  for (let x = -3; x <= 1; x++)
    for (let z = -10; z <= -6; z++) {
      const border = x === -3 || x === 1 || z === -10 || z === -6;
      const cornerCell = (x === -3 || x === 1) && (z === -10 || z === -6);
      set(x, 1, z, cornerCell ? mc("yellow_wool") : border ? mc("blue_wool") : mc("black_concrete"));
    }
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) set(...S.lever(c, r), mc("lever[face=floor,facing=south,powered=false]"));
  for (const x of [-4, 2]) { set(x, 1, -10, mc("polished_diorite_slab[type=bottom]")); set(x, 1, -6, mc("polished_diorite_slab[type=bottom]")); }

  // ---------- The tower with its telescope, north-east ----------
  const TX0 = 6, TX1 = 9, TZ0 = -10, TZ1 = -7;
  for (let x = TX0; x <= TX1; x++)
    for (let z = TZ0; z <= TZ1; z++) {
      const edge = x === TX0 || x === TX1 || z === TZ0 || z === TZ1;
      const cornerCell = (x === TX0 || x === TX1) && (z === TZ0 || z === TZ1);
      for (let y = 1; y <= 2; y++) set(x, y, z, y === 1 ? mc("polished_andesite") : mc("polished_diorite"));
      for (let y = 3; y <= 9; y++) {
        if (!edge || cornerCell) continue;
        const win = y === 6 || y === 7;
        set(x, y, z, y === 5 || y === 9 ? mc("blue_wool") : win && (x === TX0 + 1 || z === TZ1 - 1) ? mc("glass") : mc("white_concrete"));
      }
      if (cornerCell) for (let y = 3; y <= 9; y++) set(x, y, z, y % 2 ? mc("polished_diorite") : mc("chiseled_stone_bricks"));
      set(x, 10, z, cornerCell ? mc("yellow_wool") : mc("polished_diorite"));
      if (edge && !cornerCell) set(x, 11, z, mc("white_concrete"));
    }
  for (let x = TX0 + 1; x <= TX1 - 1; x++) for (let z = TZ0 + 1; z <= TZ1 - 1; z++) set(x, 12, z, mc("white_concrete"));
  set(7, 13, -8, mc("black_concrete"));
  set(6, 14, -7, mc("black_concrete"));
  set(5, 15, -6, mc("yellow_wool"));
  for (const [x, z] of [[TX0, TZ0], [TX1, TZ0], [TX0, TZ1], [TX1, TZ1]]) set(x, 11, z, mc("polished_diorite_slab[type=bottom]"));

  // ---------- The armillary sphere, south-west ----------
  const AX = -8, AY = 5, AZ = 7;
  const ringCells: [number, number][] = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [-2, 1], [2, -1], [-2, -1]];
  for (const [a, b] of ringCells) { set(AX + a, AY + b, AZ, mc("yellow_wool")); set(AX, AY + b, AZ + a, mc("yellow_wool")); }
  set(AX, AY, AZ, mc("blue_wool"));
  for (let y = 1; y <= 2; y++) set(AX, y, AZ, y === 1 ? mc("chiseled_stone_bricks") : mc("polished_diorite"));
  for (const [x, z] of [[AX - 1, AZ], [AX + 1, AZ], [AX, AZ - 1], [AX, AZ + 1]]) set(x, 1, z, mc("polished_diorite_slab[type=bottom]"));

  // ---------- A celestial globe, south-east, and lamp posts ----------
  const GX = 7, GZ = 7;
  set(GX, 1, GZ, mc("chiseled_stone_bricks"));
  set(GX, 2, GZ, mc("polished_diorite"));
  for (const [dx, dy, dz] of [[0, 3, 0], [1, 3, 0], [-1, 3, 0], [0, 3, 1], [0, 3, -1], [0, 4, 0]]) set(GX + dx, dy, GZ + dz, mc("blue_wool"));
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) set(GX + dx, 3, GZ + dz, mc("yellow_wool"));
  for (const [x, z] of [[-9, -9], [-9, -2], [-9, 1], [8, -2], [8, 1], [-2, 8], [1, 8]]) {
    for (let y = 1; y <= 2; y++) set(x, y, z, mc("spruce_fence"));
    set(x, 3, z, mc("yellow_wool"));
  }

  // ---------- Chest, mobs and triggers ----------
  adventure.chest = { pos: S.chest, cover: mc("chiseled_stone_bricks") };
  adventure.mobs = [mob("zombie", -3.5, -7, -0.5, 1), mob("zombie", 3.5, -7, -0.5, 3), mob("skeleton", -0.5, -7, 3.5, 2), mob("wolf", -6.5, 1, 2.5, 1), mob("wolf", 7.5, 1, -4.5, 3)];

  const lens: Vec3[] = [];
  for (let x = -4; x <= 3; x++) for (let z = -4; z <= 3; z++) if (ring(x, z) === 2) lens.push([x, -3, z]);
  const right: Vec3[] = LIT.map(([c, r]) => S.lever(c, r));
  const wrong: Vec3[] = [];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (!LIT.some(([a, b]) => a === c && b === r)) wrong.push(S.lever(c, r));
  const reveal: [Vec3, string][] = [];
  for (const [key, block] of Object.entries(COLOR_OF)) {
    const [c, r] = key.split(",").map(Number);
    for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) reveal.push([[-3 + 2 * c + dx, -10, -3 + 2 * r + dz], mc(block)]);
  }
  const deck: Vec3[] = [[-8.5, 1, -4.5], [7.5, 1, 3.5], [-4.5, 1, 7.5], [3.5, 1, -8.5], [-8.5, 1, 4.5], [7.5, 1, -0.5], [-0.5, 1, 7.5], [-6.5, 1, -8.5]];
  const ledge: Vec3[] = [[-4.5, -2, -4.5], [4.5, -2, 4.5], [4.5, -2, -4.5], [-4.5, -2, 4.5]];
  const z = (i: number) => summon("zombie", deck[i % deck.length]);
  const sk = (i: number) => summon("skeleton", ledge[i % ledge.length]);

  adventure.rules = [
    {
      id: "lens",
      when: { blocks: { cells: [...right.map(on), ...wrong.map(off)] } },
      then: [
        blocks(lens.map((p) => [p, CAVE])),
        blocks([...reveal, ...LIT.map(([c, r]) => [S.socket(c, r), mc("white_wool")] as [Vec3, string]), [S.marker, mc("bone_block")]]),
        sound("block.piston.extend", [-0.5, -3, -0.5], 2),
        ...([[-3, -3], [3, -3], [-3, 3], [3, 3]] as [number, number][]).map(([x, zz]) => sound("block.glass.break", [x, -3, zz], 2)),
        sound("block.note_block.pling", [-0.5, 2, -7.5], 2),
      ],
    },
    {
      id: "alarm",
      when: { blocks: { cells: lens.map(gone), min: 1, latch: true } },
      then: [sound("entity.generic.explode", [-0.5, -2, -0.5], 4), sound("entity.zombie.ambient", [-0.5, -1, -0.5], 4), z(0), z(1), z(2), z(3), sk(0), sk(1)],
    },
    {
      id: "misread",
      when: { blocks: { cells: wrong.map(on), min: 1, latch: true } },
      then: [sound("entity.creeper.primed", [-0.5, 2, -7.5], 3), sound("entity.zombie.ambient", [-0.5, 1, -4.5], 3), z(4), z(5), z(6)],
    },
    {
      id: "misread_more",
      when: { blocks: { cells: wrong.map(on), min: 3, latch: true } },
      then: [sound("entity.generic.explode", [-0.5, 2, -7.5], 3), z(0), z(7), sk(2), sk(3)],
    },
    ...DECOY.map((name, i) => ({
      id: `wrong_${name}`,
      when: { blocks: { cells: [gone(S.gems[name])] } },
      then: [sound("entity.generic.explode", S.gems[name], 3), z(i * 2), z(i * 2 + 1), sk(i)] as Action[],
    })),
    {
      id: "wake",
      when: { blocks: { cells: RIGHT.map((n) => gone(S.gems[n])), min: 1, latch: true } },
      then: [sound("entity.zombie.ambient", [-0.5, -6, -0.5], 4), z(1), z(3), z(5), summon("skeleton", [0.5, -7, -3.5])],
    },
    {
      id: "orrery",
      when: { blocks: { cells: [...RIGHT.map((n) => gone(S.gems[n])), holds(S.marker, mc("bone_block"))] } },
      then: [
        { chest: {} },
        sound("entity.player.levelup", [S.chest[0] + 0.5, -6.5, S.chest[2] + 0.5], 2),
        sound("block.note_block.pling", [-0.5, -6, -0.5], 2),
        blocks(([[-4, -4], [3, -4], [-4, 3], [3, 3]] as [number, number][]).map(([x, zz]) => [[x, -4, zz] as Vec3, mc("yellow_wool")])),
      ],
    },
  ];
  adventure.meta.description = "Read the star chart at the bottom of the well and set the nine levers of the console to match it: lit stars on, dark stars off. The glass opens and three stars show their colours. Break the three planets of those colours on the gallery; the wrong planets fight back. Breaking the glass yourself sounds the alarm.";
  adventure.blocks = w.toCells();

  const pull = (p: Vec3, note: string, fires: string[] = []) => ({ act: "pull" as const, pos: p, note, fires });
  const brk = (p: Vec3, note: string, fires: string[] = []) => ({ act: "break" as const, pos: p, note, fires });
  return {
    adventure,
    world: w,
    solve: [
      pull(S.lever(0, 0), "north-west star"),
      pull(S.lever(2, 0), "north-east star"),
      pull(S.lever(1, 1), "centre star"),
      pull(S.lever(2, 2), "south-east star", ["lens"]),
      brk(S.gems.red, "red planet", ["wake"]),
      brk(S.gems.cyan, "cyan planet"),
      brk(S.gems.green, "green planet", ["orrery"]),
    ],
    wrong: [
      { name: "break the lens by hand", steps: [brk([-1, -3, -4], "glass")], fires: ["alarm"] },
      { name: "one wrong lever", steps: [pull(S.lever(1, 0), "north star")], fires: ["misread"] },
      { name: "three wrong levers", steps: [pull(S.lever(1, 0), ""), pull(S.lever(0, 1), ""), pull(S.lever(0, 2), "")], fires: ["misread", "misread_more"] },
      { name: "right levers plus a wrong one keep the lens shut", steps: [...[[0, 0], [2, 0], [1, 1], [2, 2], [1, 2]].map(([c, r]) => pull(S.lever(c, r), ""))].reverse(), fires: ["misread"], quiet: ["lens"] },
      { name: "a decoy planet after the lens", steps: [pull(S.lever(0, 0), ""), pull(S.lever(2, 0), ""), pull(S.lever(1, 1), ""), pull(S.lever(2, 2), ""), brk(S.gems.yellow, "")], fires: ["lens", "wrong_yellow"] },
      { name: "smash the glass and guess the planets", steps: [brk([-4, -3, -2], ""), brk([3, -3, 1], ""), brk([1, -3, 3], ""), brk(S.gems.red, ""), brk(S.gems.cyan, ""), brk(S.gems.green, "")], fires: ["alarm", "wake"], quiet: ["orrery"] },
    ],
  };
}

export const STARFALL_BOUNDS = { LO, HI };

import { Vec3, Action, Rule } from "../world";
import { AIR, H0, H1, Level, blocks, hugeLevel, mc, mob, off, on, ring, sound, summon } from "./kit";

const TOP = (d: number) => (d >= 4 ? -8 : -2 * d);
const LEVER = (facing: string, powered: boolean) => mc(`lever[face=floor,facing=${facing},powered=${powered}]`);

export const SUNSPIRE = {
  blue: [-1, -4, -3] as Vec3,
  red: [-5, 0, -1] as Vec3,
  black: [-2, -6, 1] as Vec3,
  green: [0, -2, 3] as Vec3,
  chest: [0, -7, 0] as Vec3,
};

const ORDER = ["blue", "red", "black", "green"] as const;
const WOOL: Record<string, string> = { blue: "blue_wool", red: "red_wool", black: "black_wool", green: "green_wool" };
const FACING: Record<string, string> = { blue: "south", red: "east", black: "east", green: "north" };
const GLOW: Record<string, Vec3[]> = {
  blue: [[-2, -6, -3], [0, -6, -3]],
  red: [[-5, -2, -2], [-5, -2, 0]],
  black: [[-2, -8, 0], [-1, -8, 1]],
  green: [[-1, -4, 3], [1, -4, 3]],
};

export function sunspire(): Level {
  const { adventure, w, set } = hugeLevel("The Sunspire", "desert");
  const S = SUNSPIRE;

  // ---------- The sunken steps: an upside-down pyramid ----------
  for (let x = H0; x <= H1; x++)
    for (let z = H0; z <= H1; z++) {
      const d = ring(x, z);
      const top = TOP(d);
      const cornerOf = (dd: number) => (x === H0 + dd || x === H1 - dd) && (z === H0 + dd || z === H1 - dd);
      const along = x === H0 + d || x === H1 - d ? z : x;
      for (let y = -13; y <= 0; y++) {
        if (y > top) { set(x, y, z, AIR); continue; }
        if (d >= 4) {
          if (y === top) set(x, y, z, d === 5 ? mc("yellow_wool") : (x + z) & 1 ? mc("orange_wool") : mc("chiseled_sandstone"));
          else if (y >= top - 2) set(x, y, z, mc("cut_sandstone"));
          continue;
        }
        if (y === top) set(x, y, z, cornerOf(d) ? mc("chiseled_red_sandstone") : d === 0 ? mc("cut_sandstone") : mc("smooth_sandstone"));
        else if (y === top - 1) set(x, y, z, cornerOf(d) ? mc("chiseled_sandstone") : (along & 1) === 0 ? mc("chiseled_sandstone") : mc("cut_sandstone"));
        else if (y >= -12) set(x, y, z, mc("sandstone"));
      }
    }

  // ---------- The four coloured pedestals ----------
  for (const name of ORDER) {
    const [x, y, z] = S[name];
    set(x, y - 1, z, mc(WOOL[name]));
    set(x, y, z, LEVER(FACING[name], false));
  }
  // The sun stone in the middle, where the chest appears.
  set(S.chest[0], S.chest[1], S.chest[2], AIR);

  // ---------- The spire, north-east: the order is written on it ----------
  const TX0 = 6, TX1 = 9, TZ0 = -10, TZ1 = -7;
  const BANDS: Record<number, string> = { 13: "blue_wool", 11: "red_wool", 9: "black_wool", 7: "green_wool" };
  for (let x = TX0; x <= TX1; x++)
    for (let z = TZ0; z <= TZ1; z++) {
      const cornerCell = (x === TX0 || x === TX1) && (z === TZ0 || z === TZ1);
      for (let y = 1; y <= 14; y++) {
        let s: string;
        if (BANDS[y]) s = mc(BANDS[y]);
        else if (y === 1) s = mc("chiseled_sandstone");
        else if (y === 6 || y === 14) s = mc("chiseled_red_sandstone");
        else if (y <= 5) s = cornerCell ? mc("smooth_sandstone") : mc("cut_sandstone");
        else s = cornerCell ? mc("chiseled_sandstone") : mc("smooth_sandstone");
        set(x, y, z, s);
      }
    }
  for (let x = TX0 + 1; x <= TX1 - 1; x++) for (let z = TZ0 + 1; z <= TZ1 - 1; z++) set(x, 15, z, mc("cut_sandstone"));
  set(7, 16, -9, mc("orange_wool"));
  set(8, 16, -8, mc("orange_wool"));
  set(7, 16, -8, mc("orange_wool"));
  set(8, 16, -9, mc("orange_wool"));
  for (const [x, z] of [[TX0, TZ0], [TX1, TZ0], [TX0, TZ1], [TX1, TZ1]]) set(x, 15, z, mc("sandstone_wall"));

  // ---------- Obelisks along the deck, like rays of the sun ----------
  for (const [x, z] of [[-3, 9], [2, 9], [-10, -3], [-10, 2], [9, -3], [9, 2], [-3, -10], [2, -10]]) {
    for (let y = 1; y <= 3; y++) set(x, y, z, y === 1 ? mc("chiseled_sandstone") : mc("smooth_sandstone"));
    set(x, 4, z, mc("orange_wool"));
  }

  // ---------- Two palms ----------
  const palm = (x: number, z: number, lean: number) => {
    const trunk: Vec3[] = [[x, 1, z], [x, 2, z], [x, 3, z], [x + lean, 4, z], [x + lean, 5, z], [x + lean, 6, z]];
    for (const p of trunk) set(...p, mc("jungle_log[axis=y]"));
    const cx = x + lean, cy = 7;
    set(cx, cy, z, mc("jungle_leaves[persistent=true]"));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
      if (Math.abs(dx) + Math.abs(dz) === 2 && (dx === 0 || dz === 0)) set(cx + dx, cy - 1, z + dz, mc("jungle_leaves[persistent=true]"));
      else set(cx + dx, cy, z + dz, mc("jungle_leaves[persistent=true]"));
    }
    for (const [dx, dz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) set(cx + dx, cy, z + dz, mc("jungle_leaves[persistent=true]"));
  };
  palm(-9, -9, 1);
  palm(8, 8, -1);

  // ---------- A market awning in the south-west corner ----------
  for (const [x, z] of [[-10, 6], [-7, 6], [-10, 9], [-7, 9]]) for (let y = 1; y <= 2; y++) set(x, y, z, mc("spruce_fence"));
  for (let x = -10; x <= -7; x++) for (let z = 6; z <= 9; z++) set(x, 3, z, (x & 1) === 0 ? mc("white_wool") : mc("orange_wool"));
  set(-9, 1, 8, mc("hay_block[axis=x]"));
  set(-8, 1, 8, mc("hay_block[axis=z]"));
  set(-9, 1, 7, mc("hay_block[axis=y]"));
  set(-8, 1, 7, mc("flower_pot"));
  // ---------- Chest, mobs and triggers ----------
  adventure.chest = { pos: S.chest, cover: mc("chiseled_red_sandstone") };
  adventure.mobs = [mob("zombie", -1.5, -7, -1.5, 1), mob("zombie", 1.5, -7, 1.5, 3), mob("skeleton", -3.5, -3, -0.5, 1), mob("rabbit", -7.5, 1, 4.5), mob("rabbit", 6.5, 1, 3.5), mob("llama", -5.5, 1, 7.5, 2)];

  const deck: Vec3[] = [[-6.5, 1, -8.5], [3.5, 1, -8.5], [-8.5, 1, -4.5], [7.5, 1, 3.5], [-4.5, 1, 7.5], [4.5, 1, 7.5], [-8.5, 1, 4.5], [7.5, 1, -4.5], [-0.5, 1, 8.5], [-0.5, 1, -8.5]];
  const terrace: Vec3[] = [[-4.5, -1, 3.5], [3.5, -1, -4.5], [4.5, -1, 3.5]];
  let zi = 0;
  const z = () => summon("zombie", deck[zi++ % deck.length]);
  const sk = (i: number) => summon("skeleton", terrace[i % terrace.length]);
  const glow = (name: string): Action => blocks(GLOW[name].map((p) => [p, mc("yellow_wool")]));
  const chime = (p: Vec3) => sound("block.note_block.pling", [p[0] + 0.5, p[1] + 1, p[2] + 0.5], 3);

  const steps: Rule[] = [
    { id: "blue", when: { blocks: { cells: [on(S.blue)] } }, then: [glow("blue"), chime(S.blue)] },
    { id: "red", when: { blocks: { cells: [on(S.blue), on(S.red)] } }, then: [glow("red"), chime(S.red)] },
    { id: "black", when: { blocks: { cells: [on(S.blue), on(S.red), on(S.black)] } }, then: [glow("black"), chime(S.black)] },
    {
      id: "sun",
      when: { blocks: { cells: ORDER.map((n) => on(S[n])) } },
      then: [
        { chest: {} },
        glow("green"),
        blocks([[[7, 16, -9], mc("yellow_wool")], [[8, 16, -8], mc("yellow_wool")], [[7, 16, -8], mc("yellow_wool")], [[8, 16, -9], mc("yellow_wool")]]),
        sound("entity.player.levelup", [0.5, -6.5, 0.5], 3),
        sound("block.note_block.pling", [7.5, 15, -8.5], 3),
      ],
    },
  ];
  const traps: Rule[] = [];
  for (let k = 1; k < ORDER.length; k++) {
    const name = ORDER[k], before = ORDER[k - 1];
    for (let n = 1; n <= 3; n++) {
      const wave: Action[] = n === 1 ? [z(), z()] : n === 2 ? [z(), z(), z(), sound("entity.zombie.ambient", [-0.5, 0, -0.5], 3)] : [z(), z(), z(), sk(k - 1)];
      traps.push({
        id: `${name}_snap${n}`,
        when: { blocks: { cells: [on(S[name]), off(S[before])] } },
        then: [blocks([[S[name], LEVER(FACING[name], false)]]), sound("block.piston.extend", S[name], 3), sound("entity.creeper.primed", S[name], 2), ...wave],
      });
    }
  }
  adventure.rules = [...steps, ...traps];
  adventure.meta.description = "The spire tells the order, from the sun at the top down: blue, red, black, green. Pull the levers on the matching pedestals in that order. A lever pulled too early snaps back and calls up the sand's guards.";
  adventure.blocks = w.toCells();

  const pull = (p: Vec3, note: string, fires: string[] = []) => ({ act: "pull" as const, pos: p, note, fires });
  return {
    adventure,
    world: w,
    solve: [pull(S.blue, "blue lever", ["blue"]), pull(S.red, "red lever", ["red"]), pull(S.black, "black lever", ["black"]), pull(S.green, "green lever", ["sun"])],
    wrong: [
      { name: "red first", steps: [pull(S.red, "")], fires: ["red_snap1"] },
      { name: "bottom to top (green first)", steps: [pull(S.green, "")], fires: ["green_snap1"] },
      { name: "black before red", steps: [pull(S.blue, ""), pull(S.black, "")], fires: ["blue", "black_snap1"] },
      { name: "green forced four times", steps: [pull(S.green, ""), pull(S.green, ""), pull(S.green, ""), pull(S.green, "")], fires: ["green_snap1", "green_snap2", "green_snap3"], quiet: ["sun"] },
    ],
  };
}

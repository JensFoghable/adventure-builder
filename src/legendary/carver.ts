import { Vec3, CellTest } from "../world";
import { AIR, H0, H1, Level, Step, blocks, hash3, hugeLevel, mc, mob, sound, summon } from "./kit";

export const PICTURE = ["XX..XX", "XX..XX", "..XX..", ".XXXX.", ".XXXX.", ".X..X."];
const EXAMPLE = ["XX.", ".XX", "X.X"];
const TILE = "polished_andesite";

export function runs(line: string): number[] {
  const out: number[] = [];
  let c = 0;
  for (const ch of line + ".") {
    if (ch === "X") c++;
    else if (c) { out.push(c); c = 0; }
  }
  return out;
}
const strip = (r: number[]) => r.map((n) => "X".repeat(n)).join(".");
const column = (p: string[], c: number) => p.map((row) => row[c]).join("");
const clue = (i: number) => mc(i % 2 ? "orange_wool" : "yellow_wool");

export function carversRiddle(): Level {
  const { adventure, w, set, get } = hugeLevel("The Carver's Riddle", "grass", 8);
  const N = PICTURE.length;
  const cell = (c: number, r: number): Vec3 => [c, 0, r];
  const breakIt = (c: number, r: number) => PICTURE[r][c] === "X";

  // ---------- The cavern under the riddle ----------
  const cavern: Vec3[] = [];
  for (let x = -2; x <= H1; x++)
    for (let z = -2; z <= H1; z++)
      for (let y = -6; y <= -1; y++) {
        const d = ((x - 2.5) / 4.6) ** 2 + ((y + 3.2) / 2.9) ** 2 + ((z - 2.5) / 4.6) ** 2;
        if (d < 1 - 0.25 * hash3(x, y, z, 61) || (y === -1 && x >= 0 && z >= 0)) { set(x, y, z, AIR); cavern.push([x, y, z]); }
      }
  const floor = cavern.filter(([x, y, z]) => get(x, y - 1, z) !== AIR && get(x, y, z) === AIR);
  for (const [x, y, z] of floor) set(x, y - 1, z, hash3(x, y, z, 62) < 0.35 ? mc("mossy_cobblestone") : hash3(x, y, z, 63) < 0.3 ? mc("gravel") : mc("cobblestone"));
  for (const [x, y, z] of cavern) {
    if (get(x, y, z) !== AIR || get(x, y + 1, z) === AIR) continue;
    if (y <= -3 && hash3(x, y, z, 64) < 0.12) set(x, y, z, mc("cobweb"));
  }
  // The carver's bones and his tools, on the cavern floor.
  const lowest = (x: number, z: number) => { let y = -1; while (y > -7 && get(x, y - 1, z) === AIR) y--; return y; };
  set(4, lowest(4, 1), 1, mc("bone_block[axis=x]"));
  set(1, lowest(1, 1), 1, mc("hay_block[axis=y]"));
  set(5, lowest(5, 5), 5, mc("bookshelf"));

  // ---------- The riddle: a slab of stone tiles over the cavern ----------
  for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) set(...cell(c, r), mc(TILE));
  // Clue runs in wool on the grass, yellow and orange in turn: row clues to the west, column clues to the north.
  for (let r = 0; r < N; r++) {
    const s = strip(runs(PICTURE[r]));
    for (let i = 0; i < s.length; i++) if (s[s.length - 1 - i] === "X") set(-1 - i, 1, r, clue(r));
  }
  for (let c = 0; c < N; c++) {
    const s = strip(runs(column(PICTURE, c)));
    for (let i = 0; i < s.length; i++) if (s[s.length - 1 - i] === "X") set(c, 1, -1 - i, clue(c));
  }
  // Stone kerbs round the slab on its open sides.
  for (let i = 0; i < N; i++) { set(N, 0, i, mc("stone_bricks")); set(i, 0, N, mc("stone_bricks")); }

  // ---------- The carver's yard in the north-west corner ----------
  for (let x = H0; x <= -2; x++) for (let z = H0; z <= -2; z++) if (get(x, 0, z) === mc("grass_block") && hash3(x, 0, z, 65) < 0.5) set(x, 0, z, mc("coarse_dirt"));
  set(-5, 1, -5, mc("polished_andesite")); set(-4, 1, -5, mc("polished_andesite")); set(-5, 2, -5, mc("polished_andesite"));
  set(-5, 1, -3, mc("polished_diorite")); set(-6, 1, -2, mc("polished_granite"));
  set(-3, 1, -6, mc("stone_brick_slab[type=bottom]")); set(-2, 1, -6, mc("stone_brick_slab[type=bottom]"));
  set(-6, 1, -6, mc("oak_log[axis=y]")); set(-6, 2, -6, mc("oak_log[axis=y]")); set(-6, 3, -6, mc("oak_log[axis=y]"));

  // ---------- The poster on the north deck: a worked example ----------
  const BZ = -9, BX = -3;
  for (let x = BX - 1; x <= BX + 7; x++) for (let y = 1; y <= 8; y++) set(x, y, BZ, mc("white_wool"));
  EXAMPLE.forEach((row, r) => {
    for (let c = 0; c < 3; c++) set(BX + 3 + c, 4 - r, BZ, mc(row[c] === "X" ? "black_wool" : "light_gray_concrete"));
    const s = strip(runs(row));
    for (let i = 0; i < s.length; i++) if (s[s.length - 1 - i] === "X") set(BX + 2 - i, 4 - r, BZ, clue(r));
  });
  for (let c = 0; c < 3; c++) {
    const s = strip(runs(column(EXAMPLE, c)));
    for (let i = 0; i < s.length; i++) if (s[s.length - 1 - i] === "X") set(BX + 3 + c, 5 + i, BZ, clue(c));
  }
  for (let y = 1; y <= 9; y++) { set(BX - 2, y, BZ, mc("spruce_log[axis=y]")); set(BX + 8, y, BZ, mc("spruce_log[axis=y]")); }
  for (let x = BX - 2; x <= BX + 8; x++) set(x, 10, BZ, mc("spruce_slab[type=bottom]"));

  // ---------- A quarry crane on the east deck ----------
  for (let y = 1; y <= 8; y++) set(8, y, -2, mc("spruce_log[axis=y]"));
  for (let x = 4; x <= 8; x++) set(x, 9, -2, mc("spruce_log[axis=x]"));
  set(4, 8, -2, mc("spruce_fence")); set(4, 7, -2, mc("spruce_fence"));
  set(4, 6, -2, mc("polished_andesite"));
  set(8, 1, -4, mc("polished_andesite")); set(8, 1, -5, mc("polished_andesite")); set(7, 1, -5, mc("polished_andesite"));

  // ---------- Chest, mobs and triggers ----------
  const chestPos: Vec3 = [2, lowest(2, 4), 4];
  adventure.chest = { pos: chestPos, cover: mc("mossy_cobblestone") };
  adventure.mobs = [mob("zombie", -4.5, 1, -3.5, 1), mob("skeleton", -2.5, 1, -4.5, 2)];

  const tiles: CellTest[] = [];
  const wrongTiles: Vec3[] = [];
  for (let c = 0; c < N; c++)
    for (let r = 0; r < N; r++) {
      if (breakIt(c, r)) tiles.push({ pos: cell(c, r), is: AIR });
      else { tiles.push({ pos: cell(c, r), is: mc(TILE) }); wrongTiles.push(cell(c, r)); }
    }
  const SPOTS: Vec3[] = [[-3.5, 1, -2.5], [7.5, 1, 2.5], [2.5, 1, 7.5], [-2.5, 1, 7.5]];
  const torches: [Vec3, string][] = [[1, 4], [4, 4], [2, 1], [3, 1]].map(([x, z]) => [[x, lowest(x, z), z] as Vec3, mc("torch")] as [Vec3, string]).filter(([p]) => get(...p) === AIR && !(p[0] === chestPos[0] && p[2] === chestPos[2]));
  adventure.rules = [
    {
      id: "solved",
      when: { blocks: { cells: tiles } },
      then: [{ chest: {} }, blocks(torches), sound("entity.player.levelup", [3, 1, 3], 3), sound("block.note_block.pling", [3, 1, 3], 3)],
    },
    ...wrongTiles.map((p, i) => ({
      id: `crack${i + 1}`,
      when: { blocks: { cells: [{ pos: p, is: AIR }] } },
      then: [blocks([[p, mc(TILE)]]), sound("block.piston.extend", [p[0] + 0.5, 1, p[2] + 0.5], 2), sound("entity.zombie.ambient", [p[0] + 0.5, 1, p[2] + 0.5], 3), summon(i % 3 === 2 ? "skeleton" : "zombie", SPOTS[i % SPOTS.length])],
    })),
  ];
  adventure.meta.description = "A stone carver left a riddle over his cave: a slab of thirty-six tiles. The wool beside each row and north of each column counts the tiles to break, in order, with at least one whole tile between two groups; the board on the north edge shows a small one already solved. Break exactly the right tiles and the picture opens the cave. A wrong tile grows back, but it never comes back alone, and it only grows back once.";
  adventure.blocks = w.toCells();

  const solveSteps: Step[] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (breakIt(c, r)) solveSteps.push({ act: "break", pos: cell(c, r), note: `tile ${c},${r}` });
  solveSteps[solveSteps.length - 1].fires = ["solved"];
  const rightTiles = solveSteps.map((s) => s.pos);
  const brk = (p: Vec3) => ({ act: "break" as const, pos: p, note: "" });
  return {
    adventure,
    world: w,
    solve: solveSteps,
    wrong: [
      { name: "half the picture", steps: rightTiles.slice(0, 10).map(brk), fires: [] },
      { name: "one wrong tile, then the picture", steps: [brk(wrongTiles[3]), ...rightTiles.map(brk)], fires: ["crack4", "solved"], wins: true },
      { name: "three wrong tiles", steps: wrongTiles.slice(0, 3).map(brk), fires: ["crack1", "crack2", "crack3"] },
      { name: "the same wrong tile twice, then the picture", steps: [brk(wrongTiles[7]), brk(wrongTiles[7]), ...rightTiles.map(brk)], fires: ["crack8"] },
      { name: "twice, put back by hand, then the picture", steps: [brk(wrongTiles[7]), brk(wrongTiles[7]), { act: "place", pos: wrongTiles[7], block: mc(TILE), note: "" }, ...rightTiles.map(brk)], fires: ["crack8", "solved"], wins: true },
    ],
  };
}

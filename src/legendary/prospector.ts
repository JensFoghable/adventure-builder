import { Vec3, Rule, CellTest } from "../world";
import { AIR, H0, H1, Level, Step, hash3, hugeLevel, mc, mob, sound, summon } from "./kit";

type Mark = { x: number; z: number };
const VAULT: Mark = { x: 0, z: 2 };
const RED: Mark = { x: -3, z: -2 };
const PINK: Mark = { x: 4, z: 0 };
const CEIL = -5;
const FLOOR = -8;

const SIDES: [string, number, number][] = [["north", 0, -1], ["south", 0, 1], ["west", -1, 0], ["east", 1, 0]];
const SOFT = /torch|ladder|fence|cobweb|rail|lever|mushroom_block|bone_block/;

function blob(x: number, y: number, z: number, size: number, seed: number): number {
  const f = [x / size, y / size, z / size];
  const b = f.map(Math.floor);
  const t = f.map((v, i) => { const u = v - b[i]; return u * u * (3 - 2 * u); });
  let v = 0;
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 2; k++)
        v += hash3(b[0] + i, b[1] + j, b[2] + k, seed) * (i ? t[0] : 1 - t[0]) * (j ? t[1] : 1 - t[1]) * (k ? t[2] : 1 - t[2]);
  return v;
}

export function prospectorsClaim(): Level {
  const { adventure, w, set, get } = hugeLevel("The Prospector's Claim", "grass", 12);
  const inHole = (x: number, z: number) => x >= H0 && x <= H1 && z >= H0 && z <= H1;
  const shells = [VAULT, RED, PINK];
  const inShell = (x: number, y: number, z: number) => y >= FLOOR && y <= CEIL && shells.some((m) => Math.abs(x - m.x) <= 2 && Math.abs(z - m.z) <= 2);
  const solid = (x: number, y: number, z: number) => { const s = get(x, y, z); return s !== AIR && s !== "deck" && !SOFT.test(s); };

  // ---------- The rock: stone with veins of andesite, diorite and granite ----------
  for (let x = H0 - 1; x <= H1 + 1; x++)
    for (let z = H0 - 1; z <= H1 + 1; z++)
      for (let y = -11; y <= -3; y++) {
        const a = blob(x, y, z, 3, 21), b = blob(x, y, z, 3.5, 22);
        set(x, y, z, a < 0.3 ? mc("andesite") : a > 0.72 ? mc("diorite") : b > 0.7 ? mc("granite") : mc("stone"));
      }

  // ---------- Two caverns ----------
  const cave = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, seed: number) => {
    const cells: Vec3[] = [];
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
          if (!inHole(x, z) || y > -3 || y <= FLOOR) continue;
          const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
          if (d < 1 - 0.3 * hash3(x, y, z, seed) && !inShell(x, y, z)) { set(x, y, z, AIR); cells.push([x, y, z]); }
        }
    return cells;
  };
  const hollow = cave(-4, -5.2, 3, 2.7, 2.2, 2.5, 5);
  const crypt = cave(-1.5, -5.6, -5.3, 4.6, 1.9, 1.4, 9);
  const grotto = cave(4, -5.2, 4, 1.9, 2.1, 1.9, 13);
  const floorOf = (cells: Vec3[]) => cells.filter(([x, y, z]) => solid(x, y - 1, z));

  // ---------- Three sealed rooms under the three marks: the vault and two traps ----------
  for (const m of shells) {
    for (let x = m.x - 2; x <= m.x + 2; x++)
      for (let z = m.z - 2; z <= m.z + 2; z++)
        for (let y = FLOOR; y <= CEIL; y++) {
          const h = hash3(x, y, z, 33);
          set(x, y, z, h < 0.2 ? mc("mossy_stone_bricks") : h < 0.35 ? mc("cracked_stone_bricks") : mc("stone_bricks"));
        }
    for (let x = m.x - 1; x <= m.x + 1; x++) for (let z = m.z - 1; z <= m.z + 1; z++) for (let y = FLOOR + 1; y <= CEIL - 1; y++) set(x, y, z, AIR);
    set(m.x, CEIL, m.z, mc("chiseled_stone_bricks"));
  }
  // The vault: the chest on the floor, torches on two walls.
  set(VAULT.x - 1, -6, VAULT.z, mc("wall_torch[facing=east]"));
  set(VAULT.x + 1, -6, VAULT.z, mc("wall_torch[facing=west]"));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]) set(VAULT.x + dx, FLOOR, VAULT.z + dz, mc("chiseled_stone_bricks"));
  // The traps: what is left of those who dug there before.
  for (const m of [RED, PINK]) {
    set(m.x - 1, -7, m.z, mc("bone_block[axis=x]"));
    set(m.x, -7, m.z, mc("bone_block[axis=x]"));
    set(m.x + 1, -7, m.z + 1, mc("cobweb"));
    set(m.x - 1, -6, m.z - 1, mc("cobweb"));
  }

  // ---------- The mushroom hollow, under the dead tree ----------
  for (const [x, y, z] of floorOf(hollow)) set(x, y - 1, z, hash3(x, y, z, 2) < 0.5 ? mc("coarse_dirt") : mc("dirt"));
  const mushroom = (x: number, z: number, top: number, cap: string, wide: boolean) => {
    let base = top;
    while (base > FLOOR + 1 && get(x, base - 1, z) === AIR) base--;
    for (let y = base; y < top; y++) set(x, y, z, mc("stripped_birch_log[axis=y]"));
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (get(x + dx, top, z + dz) === AIR || (dx === 0 && dz === 0)) set(x + dx, top, z + dz, mc(cap));
        if (wide && Math.abs(dx) + Math.abs(dz) === 2 && get(x + dx, top - 1, z + dz) === AIR) set(x + dx, top - 1, z + dz, mc(cap));
      }
  };
  mushroom(-5, 3, -4, "red_mushroom_block", true);
  mushroom(-3, 4, -5, "brown_mushroom_block", false);
  mushroom(-4, 1, -5, "brown_mushroom_block", false);

  // ---------- The crypt: a fossil in the rock ----------
  for (const [x, y, z] of floorOf(crypt)) set(x, y - 1, z, hash3(x, y, z, 4) < 0.4 ? mc("gravel") : mc("cobblestone"));
  const cryptFloor = Math.min(...crypt.map((c) => c[1]));
  for (let x = -2; x <= 1; x++) if (get(x, cryptFloor, -5) === AIR) set(x, cryptFloor, -5, mc("bone_block[axis=x]"));
  for (const x of [-1, 1]) for (const z of [-6, -4]) if (get(x, cryptFloor, z) === AIR) set(x, cryptFloor, z, mc("bone_block[axis=z]"));
  if (get(2, cryptFloor, -5) === AIR) set(2, cryptFloor, -5, mc("bone_block[axis=y]"));
  for (const [x, y, z] of crypt) if (get(x, y, z) === AIR && get(x, y + 1, z) !== AIR && hash3(x, y, z, 8) < 0.3) set(x, y, z, mc("cobweb"));

  // ---------- The prospector's shaft and tunnel, south-east ----------
  for (let y = -5; y <= 0; y++) set(5, y, 5, AIR);
  for (let y = -5; y <= -1; y++) set(5, y, 5, mc("ladder[facing=west]"));
  for (const [x, y, z] of floorOf(grotto)) set(x, y - 1, z, mc("oak_planks"));
  for (let x = 1; x <= 4; x++) { set(x, -5, 5, AIR); set(x, -4, 5, AIR); if (get(x, -6, 5) === AIR || x < 3) set(x, -6, 5, mc("cobblestone")); }
  for (const x of [2, 4]) { set(x, -3, 5, mc("spruce_planks")); }
  set(3, -4, 5, mc("wall_torch[facing=north]"));
  set(1, -5, 5, mc("gravel"));
  set(1, -4, 5, mc("cobblestone"));
  for (const [dx, dz] of [[-1, 0], [0, -1]] as [number, number][]) set(5 + dx, 1, 5 + dz, mc("oak_fence"));

  // Torches in the caverns, on real walls.
  const torchNear = (cells: Vec3[], tx: number, tz: number) => {
    const spots: [number, Vec3, string][] = [];
    for (const [x, y, z] of cells) {
      if (get(x, y, z) !== AIR || !solid(x, y - 2, z) && !solid(x, y - 1, z)) continue;
      for (const [f, dx, dz] of SIDES) if (solid(x - dx, y, z - dz)) spots.push([Math.hypot(x - tx, z - tz), [x, y, z], f]);
    }
    spots.sort((a, b) => a[0] - b[0]);
    if (spots.length) set(...spots[0][1], mc(`wall_torch[facing=${spots[0][2]}]`));
  };
  torchNear(hollow, -6, 2);
  torchNear(hollow, -2, 5);
  torchNear(crypt, -2, -6);
  torchNear(crypt, 2, -6);
  torchNear(grotto, 5, 3);
  for (const [x, y, z] of floorOf(grotto)) if (get(x, y, z) === AIR && x === 5 && z === 3) { set(x, y, z, mc("hay_block[axis=y]")); set(x, y + 1, z, mc("pumpkin")); }

  // Gravel pockets in the rock, only where something holds them up.
  for (let x = H0; x <= H1; x++)
    for (let z = H0; z <= H1; z++)
      for (let y = -11; y <= -3; y++)
        if (!inShell(x, y, z) && get(x, y, z) !== AIR && !SOFT.test(get(x, y, z)) && solid(x, y - 1, z) && hash3(x, y, z, 41) < 0.05) set(x, y, z, mc("gravel"));

  // ---------- The camp on the claim ----------
  // The tent, with the prospector's own flag on top.
  for (let z = -5; z <= -3; z++) { set(-5, 1, z, mc("white_wool")); set(-3, 1, z, mc("white_wool")); set(-4, 2, z, mc("white_wool")); }
  set(-4, 1, -5, mc("white_wool"));
  set(-4, 1, -4, mc("white_carpet"));
  for (let y = 3; y <= 5; y++) set(-4, y, -4, mc("spruce_fence"));
  set(-4, 5, -3, mc("yellow_wool"));
  set(-4, 4, -3, mc("yellow_wool"));
  // The well.
  for (let x = 2; x <= 4; x++)
    for (let z = -5; z <= -3; z++) {
      const corner = x !== 3 && z !== -4;
      if (x === 3 && z === -4) { set(x, 0, z, mc("water")); continue; }
      set(x, 0, z, mc("cobblestone"));
      set(x, 1, z, corner ? mc("oak_fence") : mc("cobblestone_wall"));
      if (corner) set(x, 2, z, mc("oak_fence"));
      set(x, 3, z, mc("oak_slab[type=bottom]"));
    }
  set(3, 3, -4, mc("oak_slab[type=bottom]"));
  // The boulder.
  for (const [x, z] of [[0, -2], [1, -2], [0, -1], [1, -1]] as [number, number][]) { set(x, 1, z, hash3(x, 1, z, 3) < 0.5 ? mc("mossy_cobblestone") : mc("andesite")); }
  set(0, 2, -2, mc("mossy_cobblestone"));
  // The dead tree over the hollow.
  for (let y = 1; y <= 4; y++) set(-4, y, 3, mc("oak_log[axis=y]"));
  set(-3, 3, 3, mc("oak_log[axis=x]")); set(-2, 4, 3, mc("oak_log[axis=x]"));
  set(-4, 4, 2, mc("oak_log[axis=z]")); set(-4, 5, 1, mc("oak_log[axis=z]"));
  // The pond.
  for (let x = 3; x <= 4; x++) for (let z = 3; z <= 4; z++) set(x, 0, z, mc("water"));
  // A few worn paths.
  for (const [x, z] of [[-2, -4], [-1, -4], [0, -4], [1, -4], [-1, -3]] as [number, number][]) if (get(x, 0, z) === mc("grass_block")) set(x, 0, z, mc("coarse_dirt"));

  // ---------- The prospector's map on the north board: 1 block = 1 block, north is up ----------
  const pixel = (x: number, z: number): string => {
    if (x === VAULT.x && z === VAULT.z) return "yellow_wool";
    if (x === RED.x && z === RED.z) return "red_wool";
    if (x === PINK.x && z === PINK.z) return "pink_concrete";
    if (x >= -5 && x <= -3 && z >= -5 && z <= -3) return "white_wool";
    if (x === 3 && z === -4) return "blue_wool";
    if (x >= 2 && x <= 4 && z >= -5 && z <= -3) return "light_gray_wool";
    if (x >= 0 && x <= 1 && z >= -2 && z <= -1) return "black_wool";
    if (x === -4 && z === 3) return "brown_wool";
    if (x >= 3 && x <= 4 && z >= 3 && z <= 4) return "blue_wool";
    return "green_wool";
  };
  for (let x = H0; x <= H1; x++) for (let z = H0; z <= H1; z++) set(x, 6 - z, -9, mc(pixel(x, z)));
  for (let y = 1; y <= 13; y++) { set(H0 - 1, y, -9, mc("spruce_log[axis=y]")); set(H1 + 1, y, -9, mc("spruce_log[axis=y]")); }
  for (let x = H0; x <= H1; x++) set(x, 13, -9, mc("spruce_planks"));
  for (let x = H0 - 1; x <= H1 + 1; x++) set(x, 14, -9, mc("spruce_slab[type=bottom]"));

  // ---------- The prospector's cabin on the west deck ----------
  for (let x = -10; x <= -8; x++)
    for (let z = -2; z <= 2; z++) {
      const corner = (x === -10 || x === -8) && (z === -2 || z === 2);
      const wall = x === -10 || x === -8 || z === -2 || z === 2;
      for (let y = 1; y <= 3; y++) {
        if (corner) set(x, y, z, mc("spruce_log[axis=y]"));
        else if (wall) set(x, y, z, y === 2 && (z === -1 || z === 1) && x === -10 ? mc("glass_pane[east=false,west=false,north=true,south=true]") : mc("oak_planks"));
      }
      set(x, 4, z, mc("spruce_slab[type=bottom]"));
    }
  set(-8, 1, 0, mc("oak_door[facing=east,half=lower,hinge=left,open=false]"));
  set(-8, 2, 0, mc("oak_door[facing=east,half=upper,hinge=left,open=false]"));
  set(-9, 1, -1, mc("hay_block[axis=y]"));
  set(-9, 1, 1, mc("bookshelf"));

  // ---------- A lookout on the south-east corner ----------
  for (const [x, z] of [[7, 7], [9, 7], [7, 9], [9, 9]] as [number, number][]) for (let y = 1; y <= 6; y++) set(x, y, z, mc("spruce_log[axis=y]"));
  for (let x = 7; x <= 9; x++) for (let z = 7; z <= 9; z++) set(x, 6, z, mc("spruce_planks"));
  for (let x = 7; x <= 9; x++) for (let z = 7; z <= 9; z++) if (x !== 8 || z !== 8) set(x, 7, z, mc("spruce_fence"));
  set(8, 7, 8, mc("torch"));
  // Supplies on the east deck.
  set(7, 1, -2, mc("hay_block[axis=x]")); set(8, 1, -2, mc("hay_block[axis=x]")); set(7, 2, -2, mc("pumpkin"));
  set(7, 1, 0, mc("oak_planks")); set(7, 1, 1, mc("oak_slab[type=bottom]"));

  // ---------- Mobs ----------
  const standOn = (cells: Vec3[], tx: number, tz: number): [number, number, number] => {
    const ok = floorOf(cells).filter(([x, y, z]) => get(x, y, z) === AIR && get(x, y + 1, z) === AIR);
    if (!ok.length) throw new Error(`no floor to stand on near ${tx},${tz} in a cave of ${cells.length} cells`);
    ok.sort((a, b) => Math.hypot(a[0] - tx, a[2] - tz) - Math.hypot(b[0] - tx, b[2] - tz));
    const [x, y, z] = ok[0];
    return [x + 0.5, y, z + 0.5];
  };
  adventure.chest = { pos: [VAULT.x, -7, VAULT.z], cover: mc("stone_bricks") };
  adventure.mobs = [
    mob("zombie", ...standOn(hollow, -3, 2), 2),
    mob("skeleton", ...standOn(crypt, 0, -5), 1),
    mob("zombie", ...standOn(grotto, 4, 4), 3),
    mob("chicken", -6.5, 1, 7.5), mob("chicken", 7.5, 1, -4.5),
  ];

  // ---------- Triggers: breaking into any of the three rooms ----------
  const roof = (m: Mark): CellTest[] => {
    const out: CellTest[] = [];
    for (let x = m.x - 1; x <= m.x + 1; x++) for (let z = m.z - 1; z <= m.z + 1; z++) out.push({ pos: [x, CEIL, z], is: AIR });
    return out;
  };
  const top = (m: Mark, dx: number, dz: number): Vec3 => [m.x + dx + 0.5, 1, m.z + dz + 0.5];
  const trap = (id: string, m: Mark, spawns: [string, number, number][]): Rule => ({
    id,
    when: { blocks: { cells: roof(m), min: 1 } },
    then: [sound("entity.creeper.primed", top(m, 0, 0), 2), sound("entity.zombie.ambient", top(m, 0, 0), 3), ...spawns.map(([e, dx, dz]) => summon(e, top(m, dx, dz)))],
  });
  adventure.rules = [
    {
      id: "vault",
      when: { blocks: { cells: roof(VAULT), min: 1 } },
      then: [sound("entity.player.levelup", [VAULT.x + 0.5, -6, VAULT.z + 0.5], 3), sound("block.note_block.pling", [VAULT.x + 0.5, 1, VAULT.z + 0.5], 3), summon("zombie", top(VAULT, -2, -1)), summon("zombie", top(VAULT, 2, -1))],
    },
    trap("red", RED, [["zombie", 2, 1], ["zombie", -2, 1], ["skeleton", 1, 2]]),
    trap("pink", PINK, [["zombie", -2, 1], ["skeleton", 0, -2], ["zombie", -1, 2]]),
  ];
  adventure.meta.description = "An old prospector camped here and dug for treasure. His map stands on the north board, block for block like the claim, with three marks on it. He only trusted one of them: the one in the colors of his own flag. Dig there. The other marks wake things that should have stayed buried, and the caves under the camp are worth a look.";
  adventure.blocks = w.toCells();

  const dig = (m: Mark, to: number, fires: string[] = []): Step[] => {
    const out: Step[] = [];
    for (let y = 0; y >= to; y--) out.push({ act: "break", pos: [m.x, y, m.z], note: y === CEIL ? "the seal" : `ground at ${y}`, ...(y === to ? { fires } : {}) });
    return out;
  };
  return {
    adventure,
    world: w,
    solve: dig(VAULT, CEIL, ["vault"]),
    wrong: [
      { name: "dig at the red mark", steps: dig(RED, CEIL), fires: ["red"] },
      { name: "dig at the pink mark", steps: dig(PINK, CEIL), fires: ["pink"] },
      { name: "dig at both wrong marks", steps: [...dig(RED, CEIL), ...dig(PINK, CEIL)], fires: ["red", "pink"] },
      { name: "dig down beside the pink room", steps: dig({ x: 3, z: 2 }, -4), fires: [] },
    ],
  };
}

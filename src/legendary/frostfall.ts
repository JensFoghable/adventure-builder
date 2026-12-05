import { Vec3 } from "../world";
import { AIR, Level, Step, blocks, hash3, hugeLevel, inHole, mc, mob, sound, summon } from "./kit";

const RELIC = "magenta_glazed_terracotta";

function vnoise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const h = (a: number, b: number) => hash3(a, 0, b, seed);
  const fx = s(x - x0), fz = s(z - z0);
  const a = h(x0, z0) + (h(x0 + 1, z0) - h(x0, z0)) * fx;
  const b = h(x0, z0 + 1) + (h(x0 + 1, z0 + 1) - h(x0, z0 + 1)) * fx;
  return a + (b - a) * fz;
}

export const GLEN = {
  pine: [-5, -5] as [number, number],
  hill: [5, -6] as [number, number],
  cairn: [3, 4] as [number, number],
  lake: [-4, 3] as [number, number],
  chest: [0, 1, 0] as Vec3,
};

export function frostfallGlen(): Level {
  const { adventure, w, set, get } = hugeLevel("Frostfall Glen", "snow", 6);
  const G = GLEN;
  const dist = (x: number, z: number, [cx, cz]: [number, number]) => Math.hypot(x - cx, z - cz);
  const inShrine = (x: number, z: number) => Math.hypot(x, z) < 3.6;
  const inLake = (x: number, z: number) => inHole(x, z) && dist(x, z, G.lake) < 2.1 + 0.7 * vnoise(x / 2, z / 2, 82);

  // ---------- The land: rolling snow, a hill in the north-east, a hollow for the circle, a frozen pond ----------
  const height = new Map<string, number>();
  const H = (x: number, z: number) => height.get(`${x},${z}`) ?? 0;
  for (let x = -10; x <= 9; x++)
    for (let z = -10; z <= 9; z++) {
      let h = Math.round(1.25 * vnoise(x / 4, z / 4, 81)) + (inHole(x, z) ? 0 : 1);
      h = Math.max(h, Math.round(7.4 - dist(x, z, G.hill) * 1.05));
      if (inHole(x, z) && (inShrine(x, z) || inLake(x, z))) h = 0;
      height.set(`${x},${z}`, h);
      for (let y = 1; y <= h; y++) set(x, y, z, y === h ? mc("snow_block") : h >= 4 && y < h - 1 ? mc("stone") : mc("dirt"));
      if (inHole(x, z) && h === 0) set(x, 0, z, inLake(x, z) ? mc("packed_ice") : Math.hypot(x, z) < 1.6 ? mc("polished_andesite") : mc("snow_block"));
      if (h > 0 && h < 4 && hash3(x, h, z, 83) < 0.22) set(x, h + 1, z, mc("snow"));
    }
  const top = (x: number, z: number) => {
    const y = H(x, z) + 1;
    if (get(x, y, z) === mc("snow")) set(x, y, z, AIR);
    return y;
  };

  // ---------- Spruces, with leaves that never fall ----------
  const LEAF = mc("spruce_leaves[persistent=true]");
  const spruce = (x: number, z: number, tall: number) => {
    const y0 = H(x, z) + 1;
    if (get(x, y0, z) === mc("snow")) set(x, y0, z, AIR);
    for (let y = y0; y < y0 + tall; y++) set(x, y, z, mc("spruce_log[axis=y]"));
    for (let y = y0 + 2; y <= y0 + tall; y++) {
      const r = Math.max(0, Math.round((y0 + tall - y) / 2.2));
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          if ((dx || dz) && Math.abs(dx) + Math.abs(dz) > r + (r > 1 ? 1 : 0)) continue;
          if (get(x + dx, y, z + dz) === AIR || get(x + dx, y, z + dz) === mc("snow")) set(x + dx, y, z + dz, LEAF);
        }
    }
    set(x, y0 + tall, z, LEAF);
    return y0;
  };
  for (const [x, z, t] of [[-8, 6, 5], [-2, -9, 6], [8, 4, 5], [7, 8, 4], [-9, -8, 5], [-9, -5, 4]] as [number, number, number][]) spruce(x, z, t);

  // ---------- Relic A: inside the crown of the great pine ----------
  const [px, pz] = G.pine;
  const pineBase = spruce(px, pz, 8);
  const relicA: Vec3 = [px, pineBase + 2, pz];
  set(...relicA, mc(RELIC));

  // ---------- Relic C: at the back of the ice cave in the hill, behind cobwebs ----------
  const cave: Vec3[] = [];
  for (let z = -2; z >= -4; z--) for (const y of [1, 2]) cave.push([4, y, z]);
  for (let x = 3; x <= 5; x++) for (let z = -6; z <= -5; z++) for (const y of [1, 2]) cave.push([x, y, z]);
  for (const z of [0, -1]) for (let y = 1; y <= 4; y++) set(4, y, z, AIR);
  for (const p of cave) set(...p, AIR);
  for (const p of cave) if (p[1] === 1) set(p[0], 0, p[2], mc("packed_ice"));
  set(4, 1, -2, mc("cobweb")); set(4, 2, -2, mc("cobweb"));
  set(3, 2, -6, mc("cobweb"));
  const relicC: Vec3 = [4, 1, -6];
  set(...relicC, mc(RELIC));

  // ---------- Relic B: buried under the cairn ----------
  const [cx, cz] = G.cairn;
  const ch = H(cx, cz);
  const relicB: Vec3 = [cx, ch - 1, cz];
  set(...relicB, mc(RELIC));
  if (get(cx, ch + 1, cz) === mc("snow")) set(cx, ch + 1, cz, AIR);
  set(cx, ch + 1, cz, mc("cobblestone"));
  set(cx, ch + 2, cz, mc("cobblestone_slab[type=bottom]"));
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as [number, number][]) {
    const y = H(cx + dx, cz + dz) + 1;
    set(cx + dx, y, cz + dz, mc("mossy_cobblestone"));
  }

  // ---------- The circle: three pedestals that each show where their stone went, and three plain stones ----------
  const lamps: Record<string, Vec3> = {};
  const pedestal = (name: string, x: number, z: number, show: [string, string]) => {
    set(x, 1, z, mc("polished_andesite"));
    set(x, 2, z, mc(show[0])); set(x, 3, z, mc(show[1]));
    const lx = x - Math.sign(x);
    set(lx, 1, z, mc("stone_bricks"));
    lamps[name] = [lx, 2, z];
  };
  pedestal("A", -2, -2, ["spruce_log[axis=y]", "spruce_leaves[persistent=true]"]);
  pedestal("C", 2, -2, ["cobblestone", "cobweb"]);
  pedestal("B", 2, 2, ["cobblestone", "cobblestone_slab[type=bottom]"]);
  for (const [x, z] of [[-3, 0], [0, -3], [-2, 2], [0, 3]] as [number, number][]) { set(x, 1, z, mc("cobblestone_wall")); set(x, 2, z, mc("cobblestone_wall")); }

  // ---------- Bait in plain sight: on the pond, on the igloo, on the sled ----------
  const decoyLake: Vec3 = [G.lake[0], 1, G.lake[1]];
  set(...decoyLake, mc(RELIC));
  const ig = [-8, -1] as [number, number];
  const ib = H(ig[0], ig[1]);
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++)
      for (let dy = 0; dy <= 2; dy++) {
        const d = Math.hypot(dx, dy * 1.1, dz);
        const x = ig[0] + dx, z = ig[1] + dz, y = ib + 1 + dy;
        if (d <= 2.4 && d >= 1.4) set(x, y, z, mc("snow_block"));
        else if (d < 1.4) set(x, y, z, AIR);
      }
  set(ig[0] + 2, ib + 1, ig[1], AIR); set(ig[0] + 2, ib + 2, ig[1], AIR);
  const decoyIgloo: Vec3 = [ig[0], ib + 4, ig[1]];
  set(...decoyIgloo, mc(RELIC));
  const sx = 2, sz = 7, sy = H(sx, sz) + 1;
  for (const x of [sx, sx + 1]) { if (get(x, sy, sz) === mc("snow")) set(x, sy, sz, AIR); set(x, sy, sz, mc("spruce_slab[type=bottom]")); }
  set(sx - 1, sy, sz, mc("spruce_fence"));
  set(sx + 2, sy, sz, mc("spruce_planks"));
  const decoySled: Vec3 = [sx + 2, sy + 1, sz];
  set(...decoySled, mc(RELIC));

  // ---------- Chest, mobs and triggers ----------
  adventure.chest = { pos: G.chest, cover: mc("packed_ice") };
  adventure.mobs = [
    mob("skeleton", G.hill[0] + 0.5, top(G.hill[0], G.hill[1]), G.hill[1] + 0.5, 2),
    mob("rabbit", -6.5, top(-7, 6), 6.5), mob("rabbit", 6.5, top(6, 6), 6.5),
  ];
  const lit = (name: string) => blocks([[lamps[name], mc("torch")]]);
  const at = (x: number, z: number): Vec3 => [x + 0.5, top(x, z), z + 0.5];
  const relics = [relicA, relicB, relicC];
  adventure.rules = [
    { id: "stoneA", when: { blocks: { cells: [{ pos: relicA, is: AIR }] } }, then: [lit("A"), sound("block.note_block.pling", [-1.5, 2, -1.5], 3)] },
    { id: "stoneB", when: { blocks: { cells: [{ pos: relicB, is: AIR }] } }, then: [lit("B"), sound("block.note_block.pling", [2.5, 2, 2.5], 3)] },
    { id: "stoneC", when: { blocks: { cells: [{ pos: relicC, is: AIR }] } }, then: [lit("C"), sound("block.note_block.pling", [2.5, 2, -1.5], 3)] },
    {
      id: "circle",
      when: { blocks: { cells: relics.map((p) => ({ pos: p, is: AIR })), latch: true } },
      then: [{ chest: {} }, sound("block.glass.break", [0.5, 1, 0.5], 3), sound("entity.player.levelup", [0.5, 1, 0.5], 3)],
    },
    { id: "pond", when: { blocks: { cells: [{ pos: decoyLake, is: AIR }] } }, then: [sound("entity.creeper.primed", [decoyLake[0] + 0.5, 1, decoyLake[2] + 0.5], 3), summon("zombie", at(-6, 1)), summon("zombie", at(-1, 5))] },
    { id: "igloo", when: { blocks: { cells: [{ pos: decoyIgloo, is: AIR }] } }, then: [sound("entity.zombie.ambient", [ig[0] + 0.5, ib + 2, ig[1] + 0.5], 3), summon("zombie", [ig[0] + 0.5, ib + 1, ig[1] + 0.5]), summon("skeleton", at(-6, -3))] },
    { id: "sled", when: { blocks: { cells: [{ pos: decoySled, is: AIR }] } }, then: [sound("entity.creeper.primed", [sx + 2.5, sy + 1, sz + 0.5], 3), summon("zombie", at(0, 8)), summon("zombie", at(5, 7))] },
  ];
  adventure.meta.description = "Three frost-stones were taken from the circle in the glen and hidden where nobody would look. Each empty pedestal still shows where its stone went, and its lamp lights when the stone is broken free. When all three are found the ice on the altar breaks. The stones left lying in plain sight are bait.";
  adventure.blocks = w.toCells();

  const brk = (pos: Vec3, note: string, fires: string[] = []): Step => ({ act: "break", pos, note, fires });
  const leaf: Vec3 = [relicA[0] + 1, relicA[1], relicA[2]];
  return {
    adventure,
    world: w,
    hidden: [{ pos: relicA, note: "the stone in the pine" }, { pos: relicB, note: "the stone under the cairn" }],
    solve: [
      brk(leaf, "pine needles beside the trunk"), brk(relicA, "the stone in the pine", ["stoneA"]),
      brk([cx, ch + 2, cz], "the cairn's cap"), brk([cx, ch + 1, cz], "the cairn"), brk([cx, ch, cz], "snow under the cairn"), brk(relicB, "the buried stone", ["stoneB"]),
      brk([4, 1, -2], "cobweb at the cave mouth"), brk(relicC, "the stone in the ice cave", ["stoneC", "circle"]),
    ],
    wrong: [
      { name: "take the bait", steps: [brk(decoyLake, ""), brk(decoyIgloo, ""), brk(decoySled, "")], fires: ["pond", "igloo", "sled"] },
      { name: "two stones only", steps: [brk(leaf, ""), brk(relicA, ""), brk([4, 1, -2], ""), brk(relicC, "")], fires: ["stoneA", "stoneC"] },
    ],
  };
}

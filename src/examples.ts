import { GROUNDS, PRESETS, World, newAdventure, Adventure } from "./world";

export function leverCellar(): { adventure: Adventure; world: World } {
  const { adventure, world } = newAdventure("The Lever Cellar", "Earthforge", "UNCOMMON", PRESETS[0], 13, GROUNDS[0]);
  const set = (x: number, y: number, z: number, s: string) => world.set(x, y, z, s);
  for (let x = -5; x <= 4; x++) for (let z = -5; z <= 4; z++) for (let y = -7; y <= -2; y++) {
    const wall = x === -5 || x === 4 || z === -5 || z === 4 || y === -7 || y === -2;
    set(x, y, z, wall ? (y === -7 ? "minecraft:cobblestone" : "minecraft:stone_bricks") : "minecraft:air");
  }
  for (const [x, z] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) set(x, -4, z, "minecraft:wall_torch[facing=" + (z < 0 ? "south" : "north") + "]");
  for (let y = -6; y <= 0; y++) {
    set(1, y, 1, "minecraft:ladder[facing=north]");
    if (y <= -3) set(1, y, 2, "minecraft:stone_bricks");
  }
  set(-3, -6, -3, "minecraft:lever[face=floor,facing=south,powered=false]");
  set(-1, -6, -4, "minecraft:mossy_cobblestone");
  set(2, -6, -3, "minecraft:cobweb");
  set(-4, -6, 2, "minecraft:poppy");
  set(-2, 1, -2, "minecraft:oak_log[axis=y]");
  for (let y = 2; y <= 3; y++) set(-2, y, -2, "minecraft:oak_log[axis=y]");
  for (let x = -2; x <= 0; x++) for (let z = -2; z <= 0; z++) for (let y = 3; y <= 4; y++) if (!(x === -2 && z === -2 && y === 3)) set(x, y, z, "minecraft:oak_leaves");
  set(1, 1, -2, "minecraft:dandelion");
  set(-1, 1, 1, "minecraft:short_grass");
  adventure.chest = { pos: [0, -6, -2], cover: "minecraft:cobblestone" };
  adventure.mobs = [
    { id: "minecraft:zombie", pos: [-2.5, -6, 1.5], yaw: 0 },
    { id: "minecraft:skeleton", pos: [2.5, -6, -1.5], yaw: 0 },
    { id: "minecraft:pig", pos: [0.5, 1, 0.5], yaw: 1 },
  ];
  adventure.rules = [
    {
      id: "chest",
      when: { blocks: { cells: [{ pos: [-3, -6, -3], is: "minecraft:lever[powered=true]" }] }, mobsCleared: true },
      then: [{ chest: {} }],
    },
  ];
  adventure.meta.description = "Climb down, beat the zombie and the skeleton, and pull the lever to find the chest.";
  adventure.blocks = world.toCells();
  return { adventure, world };
}

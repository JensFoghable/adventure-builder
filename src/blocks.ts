import allowed from "./allowed.json";
import { parseState, formatState, Props } from "./state";

export type Shape =
  | "cube" | "slab" | "stairs" | "post" | "pane" | "gate" | "door" | "trapdoor" | "flat" | "torch"
  | "small" | "wall" | "cross" | "pot" | "liquid" | "cactus" | "snow";

export type Category = "Ground" | "Stone" | "Wood" | "Building" | "Plants" | "Decoration" | "Redstone" | "Liquids" | "Colors";

export interface BlockInfo {
  name: string;
  shape: Shape;
  category: Category;
  solid: boolean;
  opaque: boolean;
  cutout: boolean;
  interact?: "toggle" | "button" | "open";
  source?: boolean;
  consumer?: boolean;
  defaults: Props;
}

const COLORS = ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray", "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"];

const PLANTS = ["poppy", "dandelion", "azure_bluet", "cornflower", "oxeye_daisy", "orange_tulip", "red_tulip", "blue_orchid", "lily_of_the_valley", "fern", "short_grass", "dead_bush", "brown_mushroom", "red_mushroom", "sugar_cane", "cobweb"];

function shapeOf(n: string): Shape {
  if (n === "water" || n === "lava") return "liquid";
  if (n.endsWith("_slab")) return "slab";
  if (n.endsWith("_stairs")) return "stairs";
  if (n.endsWith("_fence_gate")) return "gate";
  if (n.endsWith("_fence") || n.endsWith("_wall")) return "post";
  if (n.endsWith("glass_pane") || n === "iron_bars") return "pane";
  if (n.endsWith("_door")) return "door";
  if (n.endsWith("_trapdoor")) return "trapdoor";
  if (n.endsWith("_pressure_plate") || n.endsWith("_carpet") || n.endsWith("rail") || n === "redstone_wire" || n === "lily_pad" || n === "repeater") return "flat";
  if (n === "snow") return "snow";
  if (n.endsWith("torch")) return "torch";
  if (n === "lever" || n.endsWith("_button") || n === "tripwire_hook") return "small";
  if (n === "ladder" || n === "vine") return "wall";
  if (PLANTS.includes(n)) return "cross";
  if (n.startsWith("potted_") || n === "flower_pot") return "pot";
  if (n === "cactus") return "cactus";
  return "cube";
}

function categoryOf(n: string, shape: Shape): Category {
  if (shape === "liquid") return "Liquids";
  if (/redstone|lever|button|pressure_plate|repeater|rail|note_block|tripwire|lamp/.test(n)) return "Redstone";
  if (COLORS.some((c) => n.startsWith(c + "_")) && /wool|carpet|concrete|terracotta|stained/.test(n)) return "Colors";
  if (shape === "cross" || /leaves|log|vine|lily|cactus|melon|pumpkin|mushroom_block|hay|sapling/.test(n)) return /log/.test(n) ? "Wood" : "Plants";
  if (/oak|spruce|birch|jungle|acacia|dark_oak|planks|bookshelf|ladder/.test(n)) return "Wood";
  if (/^(grass_block|dirt|coarse_dirt|dirt_path|sand|gravel|snow|snow_block|ice|packed_ice|clay|bedrock)$/.test(n) || n.endsWith("_ore")) return "Ground";
  if (/door|trapdoor|glass|iron_bars|torch|pot|cauldron|cobweb|bone_block|glowstone|_block$/.test(n)) return "Decoration";
  if (/stone|cobble|granite|diorite|andesite|sandstone|brick|prismarine/.test(n)) return "Stone";
  return "Building";
}

function defaultsOf(n: string, shape: Shape): Props {
  switch (shape) {
    case "slab": return { type: "bottom" };
    case "stairs": return { facing: "north", half: "bottom" };
    case "door": return { facing: "north", half: "lower", hinge: "left", open: "false", powered: "false" };
    case "trapdoor": return { facing: "north", half: "bottom", open: "false", powered: "false" };
    case "gate": return { facing: "north", open: "false", powered: "false", in_wall: "false" };
    case "small":
      if (n === "lever") return { face: "floor", facing: "north", powered: "false" };
      if (n === "tripwire_hook") return { facing: "north", attached: "false", powered: "false" };
      return { face: "floor", facing: "north", powered: "false" };
    case "wall": return n === "ladder" ? { facing: "north" } : { north: "true" };
    case "torch":
      if (n.includes("wall_torch")) return n.startsWith("redstone") ? { facing: "north", lit: "true" } : { facing: "north" };
      return n.startsWith("redstone") ? { lit: "true" } : {};
    case "snow": return { layers: "1" };
  }
  if (n.endsWith("_log")) return { axis: "y" };
  if (n === "redstone_lamp") return { lit: "false" };
  if (n === "redstone_wire") return { power: "0" };
  if (n.endsWith("_pressure_plate")) return { powered: "false" };
  if (n === "repeater") return { facing: "north", delay: "1", powered: "false", locked: "false" };
  if (n === "rail") return { shape: "north_south" };
  if (n === "powered_rail" || n === "detector_rail") return { shape: "north_south", powered: "false" };
  if (n === "redstone_ore") return { lit: "false" };
  if (n === "note_block") return { instrument: "harp", note: "0", powered: "false" };
  return {};
}

function build(id: string): BlockInfo {
  const n = id.replace(/^minecraft:/, "");
  const shape = shapeOf(n);
  const cutout = /leaves|glass|ice$|cobweb|iron_bars|vine|ladder|rail|lily_pad|spawner/.test(n) || ["cross", "pot", "torch", "pane", "post", "gate", "door", "trapdoor", "flat", "small", "wall", "liquid"].includes(shape);
  const fullCube = shape === "cube" || shape === "cactus";
  const info: BlockInfo = {
    name: id,
    shape,
    category: categoryOf(n, shape),
    solid: !["cross", "torch", "small", "wall", "flat", "liquid"].includes(shape) && n !== "cobweb",
    opaque: fullCube && !cutout && shape !== "cactus",
    cutout,
    defaults: defaultsOf(n, shape),
  };
  if (n === "lever") { info.interact = "toggle"; info.source = true; }
  if (n.endsWith("_button")) { info.interact = "button"; info.source = true; }
  if (n.endsWith("_pressure_plate") || n === "redstone_block" || n.startsWith("redstone_torch") || n.startsWith("redstone_wall_torch") || n === "detector_rail") info.source = true;
  if ((shape === "door" || shape === "trapdoor" || shape === "gate") && !n.startsWith("iron_")) info.interact = "open";
  if (shape === "door" || shape === "trapdoor" || shape === "gate" || n === "redstone_lamp" || n === "redstone_wire" || n === "repeater" || n === "powered_rail" || n === "note_block") info.consumer = true;
  return info;
}

export const BLOCKS = new Map<string, BlockInfo>();
for (const id of allowed as string[]) BLOCKS.set(id, build(id));
BLOCKS.set("minecraft:bedrock", { ...build("minecraft:bedrock"), category: "Ground" });

export function info(state: string): BlockInfo | undefined {
  return BLOCKS.get(parseState(state).name);
}

export function defaultState(name: string): string {
  const b = BLOCKS.get(name);
  return formatState(name, b ? b.defaults : {});
}

export const CATEGORIES: Category[] = ["Ground", "Stone", "Wood", "Building", "Plants", "Decoration", "Colors", "Redstone", "Liquids"];

export function paletteFor(cat: Category): string[] {
  return [...BLOCKS.values()].filter((b) => b.category === cat && b.name !== "minecraft:bedrock" && !b.name.includes("wall_torch")).map((b) => b.name);
}

export type Rarity = "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY";

export const CARRIER: Record<Rarity, string> = {
  COMMON: "minecraft:ochre_froglight[axis=x]",
  UNCOMMON: "minecraft:ochre_froglight[axis=z]",
  RARE: "minecraft:verdant_froglight[axis=x]",
  EPIC: "minecraft:pearlescent_froglight[axis=x]",
  LEGENDARY: "minecraft:pearlescent_froglight[axis=z]",
};

export const RARITY_COLOR: Record<Rarity, string> = {
  COMMON: "#b9c2c9",
  UNCOMMON: "#58c35b",
  RARE: "#3d8be8",
  EPIC: "#a46be8",
  LEGENDARY: "#f0b429",
};

export interface MobInfo {
  id: string;
  hostile: boolean;
  color: string;
  size: [number, number, number];
}

const MOB_LIST: [string, boolean, string, [number, number, number]][] = [
  ["zombie", true, "#4f8a4a", [0.6, 1.9, 0.6]],
  ["husk", true, "#a8925a", [0.6, 1.9, 0.6]],
  ["drowned", true, "#3f8f8a", [0.6, 1.9, 0.6]],
  ["skeleton", true, "#d8d8d0", [0.6, 1.95, 0.6]],
  ["stray", true, "#a9c2c8", [0.6, 1.95, 0.6]],
  ["spider", true, "#3a3330", [1.4, 0.9, 1.4]],
  ["cave_spider", true, "#1f4a55", [0.7, 0.5, 0.7]],
  ["creeper", true, "#4fb04a", [0.6, 1.7, 0.6]],
  ["slime", true, "#78c858", [1.0, 1.0, 1.0]],
  ["witch", true, "#5a3a6a", [0.6, 1.95, 0.6]],
  ["silverfish", true, "#8a8f94", [0.4, 0.3, 0.4]],
  ["pig", false, "#f0a0a0", [0.9, 0.9, 0.9]],
  ["cow", false, "#5a4030", [0.9, 1.4, 0.9]],
  ["mooshroom", false, "#b8302a", [0.9, 1.4, 0.9]],
  ["sheep", false, "#eeeeee", [0.9, 1.3, 0.9]],
  ["chicken", false, "#f5f5f0", [0.4, 0.7, 0.4]],
  ["rabbit", false, "#9a7a5a", [0.4, 0.5, 0.4]],
  ["wolf", false, "#c8c8c8", [0.6, 0.85, 0.6]],
  ["cat", false, "#e0a050", [0.6, 0.7, 0.6]],
  ["fox", false, "#e07a30", [0.6, 0.7, 0.6]],
  ["horse", false, "#8a5a30", [1.4, 1.6, 1.4]],
  ["llama", false, "#e0d0b0", [0.9, 1.87, 0.9]],
  ["bee", false, "#f0c030", [0.7, 0.6, 0.7]],
  ["squid", false, "#2a4a7a", [0.8, 0.8, 0.8]],
  ["villager", false, "#9a6a4a", [0.6, 1.95, 0.6]],
  ["iron_golem", false, "#d0ccc4", [1.4, 2.7, 1.4]],
];

export const MOBS: MobInfo[] = MOB_LIST.map(([id, hostile, color, size]) => ({ id: "minecraft:" + id, hostile, color, size }));

export function mobInfo(id: string): MobInfo {
  return MOBS.find((m) => m.id === id) ?? MOBS[0];
}

import { BLOCKS, defaultState } from "./blocks";
import { formatState, parseState, shortName } from "./state";
import { Vec3 } from "./world";

const DIR_OF_NORMAL: Record<string, string> = { "1,0,0": "east", "-1,0,0": "west", "0,0,1": "south", "0,0,-1": "north" };
const OPPOSITE: Record<string, string> = { north: "south", south: "north", east: "west", west: "east" };

export function facingFromDir(x: number, z: number): string {
  if (Math.abs(x) > Math.abs(z)) return x > 0 ? "east" : "west";
  return z > 0 ? "south" : "north";
}

export function placements(name: string, cell: Vec3, normal: Vec3, lookFacing: string, upperHalf: boolean): [Vec3, string][] {
  const b = BLOCKS.get(name);
  if (!b) return [[cell, name]];
  const base = parseState(defaultState(name));
  const props = { ...base.props };
  const n = shortName(name);
  const side = DIR_OF_NORMAL[normal.join(",")];
  const top = normal[1] === 1, bottom = normal[1] === -1;
  switch (b.shape) {
    case "stairs":
      props.facing = lookFacing;
      props.half = bottom || (!top && upperHalf) ? "top" : "bottom";
      break;
    case "slab":
      props.type = bottom || (!top && upperHalf) ? "top" : "bottom";
      break;
    case "trapdoor":
      props.facing = OPPOSITE[lookFacing];
      props.half = bottom || (!top && upperHalf) ? "top" : "bottom";
      break;
    case "door": {
      props.facing = lookFacing;
      const above: Vec3 = [cell[0], cell[1] + 1, cell[2]];
      return [[cell, formatState(name, { ...props, half: "lower" })], [above, formatState(name, { ...props, half: "upper" })]];
    }
    case "gate":
      props.facing = lookFacing;
      break;
    case "torch":
      if (side) {
        const wall = n === "redstone_torch" ? "minecraft:redstone_wall_torch" : n === "torch" ? "minecraft:wall_torch" : name;
        if (BLOCKS.has(wall) || wall !== name) return [[cell, formatState(wall, { ...(n.startsWith("redstone") ? { lit: "true" } : {}), facing: side })]];
      }
      if (n.includes("wall_torch")) return [[cell, formatState(n.startsWith("redstone") ? "minecraft:redstone_torch" : "minecraft:torch", n.startsWith("redstone") ? { lit: "true" } : {})]];
      break;
    case "small":
      if (n === "tripwire_hook") { props.facing = side ?? OPPOSITE[lookFacing]; break; }
      props.face = top ? "floor" : bottom ? "ceiling" : "wall";
      props.facing = side ?? lookFacing;
      break;
    case "wall":
      if (n === "ladder") props.facing = side ?? OPPOSITE[lookFacing];
      else {
        for (const k of ["north", "south", "east", "west", "up"]) delete props[k];
        const attach = side ? OPPOSITE[side] : "north";
        props[attach] = "true";
      }
      break;
  }
  if (n.endsWith("_log") || n.startsWith("stripped_")) props.axis = normal[0] ? "x" : normal[2] ? "z" : "y";
  if (n === "repeater") props.facing = OPPOSITE[lookFacing];
  if (n === "rail" || n === "powered_rail" || n === "detector_rail") props.shape = lookFacing === "east" || lookFacing === "west" ? "east_west" : "north_south";
  return [[cell, formatState(name, props)]];
}

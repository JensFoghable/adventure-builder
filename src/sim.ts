import { info } from "./blocks";
import { parseState, shortName, withProps } from "./state";
import { AIR, DECK, Vec3, World } from "./world";

const N6: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

export class Redstone {
  private readonly buttons = new Map<string, number>();
  private readonly lastPowered = new Set<string>();

  constructor(private readonly world: World) {}

  use(x: number, y: number, z: number): boolean {
    const s = this.world.get(x, y, z);
    const b = info(s);
    if (!b?.interact) return false;
    const p = parseState(s).props;
    if (b.interact === "toggle") {
      this.world.set(x, y, z, withProps(s, { powered: p.powered === "true" ? "false" : "true" }));
      return true;
    }
    if (b.interact === "button") {
      this.world.set(x, y, z, withProps(s, { powered: "true" }));
      this.buttons.set(key(x, y, z), shortName(s).startsWith("stone") ? 20 : 30);
      return true;
    }
    if (b.interact === "open") {
      this.setOpen(x, y, z, p.open !== "true");
      return true;
    }
    return false;
  }

  private setOpen(x: number, y: number, z: number, open: boolean) {
    const s = this.world.get(x, y, z);
    this.world.set(x, y, z, withProps(s, { open: String(open) }));
    if (info(s)?.shape === "door") {
      const other = parseState(s).props.half === "upper" ? y - 1 : y + 1;
      const o = this.world.get(x, other, z);
      if (info(o)?.shape === "door") this.world.set(x, other, z, withProps(o, { open: String(open) }));
    }
  }

  tick(occupied: Set<string>): void {
    const w = this.world;
    for (const [k, t] of [...this.buttons]) {
      if (t <= 1) {
        this.buttons.delete(k);
        const [x, y, z] = k.split(",").map(Number);
        const s = w.get(x, y, z);
        if (info(s)?.interact === "button") w.set(x, y, z, withProps(s, { powered: "false" }));
      } else this.buttons.set(k, t - 1);
    }

    const sources: Vec3[] = [];
    const wires: Vec3[] = [];
    const consumers: Vec3[] = [];
    w.forEach((x, y, z, s) => {
      if (s === DECK) return;
      const n = shortName(s);
      const b = info(s);
      if (!b) return;
      if (n.endsWith("_pressure_plate") || n === "detector_rail") {
        const on = occupied.has(key(x, y, z));
        if ((parseState(s).props.powered === "true") !== on) w.set(x, y, z, withProps(s, { powered: String(on) }));
      }
      const st = w.get(x, y, z);
      const p = parseState(st).props;
      if (b.source && (n === "redstone_block" || n.includes("redstone_torch") || n.includes("redstone_wall_torch") || p.powered === "true")) sources.push([x, y, z]);
      if (n === "redstone_wire" || n === "repeater") wires.push([x, y, z]);
      if (b.consumer && n !== "redstone_wire" && n !== "repeater") consumers.push([x, y, z]);
    });

    const power = new Map<string, number>();
    const queue: [number, number, number, number][] = [];
    const isWire = (x: number, y: number, z: number) => { const n = shortName(w.get(x, y, z)); return n === "redstone_wire" || n === "repeater"; };
    const conductors = new Set<string>();
    for (const [x, y, z] of sources) {
      for (const [dx, dy, dz] of N6) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (isWire(nx, ny, nz)) queue.push([nx, ny, nz, 15]);
        const o = info(w.get(nx, ny, nz));
        if (o?.opaque) conductors.add(key(nx, ny, nz));
      }
    }
    for (const c of [...conductors]) {
      const [x, y, z] = c.split(",").map(Number);
      for (const [dx, dy, dz] of N6) if (isWire(x + dx, y + dy, z + dz)) queue.push([x + dx, y + dy, z + dz, 15]);
    }
    while (queue.length) {
      const [x, y, z, lvl] = queue.shift()!;
      const k = key(x, y, z);
      if ((power.get(k) ?? 0) >= lvl) continue;
      power.set(k, lvl);
      const rep = shortName(w.get(x, y, z)) === "repeater";
      const next = rep ? 15 : lvl - 1;
      if (next <= 0) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (const dy of [0, 1, -1]) {
          const nx = x + dx, ny = y + dy, nz = z + dz;
          if (isWire(nx, ny, nz)) { queue.push([nx, ny, nz, next]); break; }
        }
      }
    }
    for (const [x, y, z] of wires) {
      const s = w.get(x, y, z);
      const lvl = power.get(key(x, y, z)) ?? 0;
      if (shortName(s) === "redstone_wire") {
        if (parseState(s).props.power !== String(lvl)) w.set(x, y, z, withProps(s, { power: String(lvl) }));
      } else {
        const on = lvl > 0;
        if ((parseState(s).props.powered === "true") !== on) w.set(x, y, z, withProps(s, { powered: String(on) }));
      }
      if (lvl > 0) {
        const below = info(w.get(x, y - 1, z));
        if (below?.opaque) conductors.add(key(x, y - 1, z));
      }
    }

    const powered = (x: number, y: number, z: number) => {
      for (const [dx, dy, dz] of N6) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        const k = key(nx, ny, nz);
        if ((power.get(k) ?? 0) > 0 || conductors.has(k)) return true;
        if (sources.some(([sx, sy, sz]) => sx === nx && sy === ny && sz === nz)) return true;
      }
      return false;
    };

    for (const [x, y, z] of consumers) {
      const s = w.get(x, y, z);
      const b = info(s);
      if (!b) continue;
      const n = shortName(s);
      let on = powered(x, y, z);
      if (b.shape === "door") {
        const other = parseState(s).props.half === "upper" ? y - 1 : y + 1;
        on = on || powered(x, other, z);
      }
      const k = key(x, y, z);
      const was = this.lastPowered.has(k);
      if (on) this.lastPowered.add(k); else this.lastPowered.delete(k);
      if (n === "redstone_lamp") {
        if ((parseState(s).props.lit === "true") !== on) w.set(x, y, z, withProps(s, { lit: String(on) }));
      } else if (b.shape === "door" || b.shape === "trapdoor" || b.shape === "gate") {
        if (on !== was) {
          w.set(x, y, z, withProps(w.get(x, y, z), { powered: String(on), open: String(on) }));
        }
      } else if (n === "powered_rail" || n === "note_block") {
        if ((parseState(s).props.powered === "true") !== on) w.set(x, y, z, withProps(s, { powered: String(on) }));
      }
    }
  }
}

export function explode(world: World, cx: number, cy: number, cz: number, r: number, keep: (x: number, y: number, z: number) => boolean): number {
  let n = 0;
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 + (z + 0.5 - cz) ** 2 > r * r) continue;
        if (!world.editable(x, y, z) || keep(x, y, z)) continue;
        const s = world.get(x, y, z);
        if (s === AIR || shortName(s) === "bedrock" || shortName(s) === "water") continue;
        world.set(x, y, z, AIR);
        n++;
      }
  return n;
}

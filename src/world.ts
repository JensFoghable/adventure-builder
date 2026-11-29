import { Rarity } from "./blocks";

export type Vec3 = [number, number, number];

export interface PlatePreset {
  id: string;
  label: string;
  ring: [number, number];
  opening: [number, number];
  note: string;
}

export const PRESETS: PlatePreset[] = [
  { id: "small", label: "Small", ring: [12, 12], opening: [4, 4], note: "12×12 plate with a 4×4 hole. Like 118 of the original adventures." },
  { id: "wide", label: "Wide hole", ring: [12, 12], opening: [8, 8], note: "12×12 plate with an 8×8 hole." },
  { id: "large", label: "Large", ring: [16, 16], opening: [8, 8], note: "16×16 plate with an 8×8 hole. Like 29 originals, mostly rare and epic." },
  { id: "huge", label: "Huge", ring: [20, 20], opening: [12, 12], note: "20×20 plate with a 12×12 hole, for legendary adventures. Bigger than any original; not proven on phones yet." },
];

export interface GroundTheme {
  id: string;
  label: string;
  top: string;
  under: string;
  fill: string;
}

export const GROUNDS: GroundTheme[] = [
  { id: "grass", label: "Grass", top: "minecraft:grass_block", under: "minecraft:dirt", fill: "minecraft:stone" },
  { id: "desert", label: "Desert", top: "minecraft:sand", under: "minecraft:sand", fill: "minecraft:sandstone" },
  { id: "snow", label: "Snow", top: "minecraft:snow_block", under: "minecraft:dirt", fill: "minecraft:stone" },
  { id: "stone", label: "Stone", top: "minecraft:stone", under: "minecraft:stone", fill: "minecraft:stone" },
  { id: "dirt", label: "Dirt", top: "minecraft:coarse_dirt", under: "minecraft:dirt", fill: "minecraft:dirt" },
];

export interface Plate {
  preset: string;
  ring: [number, number];
  opening: [number, number];
  depth: number;
  height: number;
  ground: string;
}

export interface MobPlacement {
  id: string;
  pos: Vec3;
  yaw: number;
}

export interface CellTest {
  pos: Vec3;
  is?: string | string[];
  not?: string | string[];
}

export interface When {
  blocks?: { cells: CellTest[]; min?: number; latch?: boolean };
  mobsCleared?: true | { within: [Vec3, Vec3] };
}

export type Action =
  | { chest: Record<string, never> }
  | { setBlocks: { cells: { pos: Vec3; block: string }[] } }
  | { summon: { entity: string; pos: Vec3 } }
  | { sound: { sound: string; pos: Vec3; volume?: number; pitch?: number } };

export const SOUNDS: { id: string; label: string }[] = [
  { id: "minecraft:block.piston.extend", label: "Piston" },
  { id: "minecraft:block.stone.break", label: "Stone breaking" },
  { id: "minecraft:block.glass.break", label: "Glass breaking" },
  { id: "minecraft:entity.generic.explode", label: "Explosion" },
  { id: "minecraft:entity.creeper.primed", label: "Creeper hiss" },
  { id: "minecraft:block.note_block.pling", label: "Chime" },
  { id: "minecraft:entity.player.levelup", label: "Level up" },
  { id: "minecraft:entity.zombie.ambient", label: "Zombie groan" },
];

export interface Rule {
  id: string;
  when: When;
  then: Action[];
}

export interface Adventure {
  format: "earthforge-adventure";
  version: 1;
  meta: { name: string; author: string; rarity: Rarity; description: string; license?: string };
  plate: Plate;
  blocks: { palette: string[]; cells: [number, number, number, number][] };
  chest: { pos: Vec3; cover: string } | null;
  mobs: MobPlacement[];
  start: Action[];
  rules: Rule[];
}

export const AIR = "minecraft:air";
export const CAVE_AIR = "minecraft:cave_air";
export const DECK = "deck";

export class World {
  readonly plate: Plate;
  readonly W: number;
  readonly D: number;
  readonly H: number;
  readonly minX: number;
  readonly minZ: number;
  readonly minY: number;
  readonly maxY: number;
  readonly openMinX: number;
  readonly openMaxX: number;
  readonly openMinZ: number;
  readonly openMaxZ: number;
  private readonly cells: Uint16Array;
  private readonly palette: string[] = [AIR];
  private readonly index = new Map<string, number>([[AIR, 0]]);
  version = 0;

  constructor(plate: Plate) {
    this.plate = plate;
    this.W = plate.ring[0];
    this.D = plate.ring[1];
    this.minX = -this.W / 2;
    this.minZ = -this.D / 2;
    this.minY = -plate.depth;
    this.maxY = plate.height;
    this.H = this.maxY - this.minY + 1;
    this.openMinX = -plate.opening[0] / 2;
    this.openMaxX = plate.opening[0] / 2 - 1;
    this.openMinZ = -plate.opening[1] / 2;
    this.openMaxZ = plate.opening[1] / 2 - 1;
    this.cells = new Uint16Array(this.W * this.D * this.H);
  }

  inside(x: number, y: number, z: number): boolean {
    return x >= this.minX && x < this.minX + this.W && z >= this.minZ && z < this.minZ + this.D && y >= this.minY && y <= this.maxY;
  }

  inOpening(x: number, z: number): boolean {
    return x >= this.openMinX && x <= this.openMaxX && z >= this.openMinZ && z <= this.openMaxZ;
  }

  isDeck(x: number, y: number, z: number): boolean {
    return y === 0 && !this.inOpening(x, z) && this.inside(x, y, z);
  }

  editable(x: number, y: number, z: number): boolean {
    if (!this.inside(x, y, z)) return false;
    if (y === this.minY) return false;
    if (y === 0 && !this.inOpening(x, z)) return false;
    return true;
  }

  private i(x: number, y: number, z: number): number {
    return ((y - this.minY) * this.D + (z - this.minZ)) * this.W + (x - this.minX);
  }

  get(x: number, y: number, z: number): string {
    if (!this.inside(x, y, z)) return AIR;
    if (this.isDeck(x, y, z)) return DECK;
    return this.palette[this.cells[this.i(x, y, z)]];
  }

  private readonly caveAir = new Set<number>();

  isCaveAir(x: number, y: number, z: number): boolean {
    return this.inside(x, y, z) && this.caveAir.has(this.i(x, y, z));
  }

  set(x: number, y: number, z: number, state: string): void {
    if (!this.inside(x, y, z) || this.isDeck(x, y, z)) return;
    if (state === CAVE_AIR) {
      this.cells[this.i(x, y, z)] = 0;
      this.caveAir.add(this.i(x, y, z));
      this.version++;
      return;
    }
    this.caveAir.delete(this.i(x, y, z));
    let p = this.index.get(state);
    if (p === undefined) {
      p = this.palette.length;
      this.palette.push(state);
      this.index.set(state, p);
    }
    this.cells[this.i(x, y, z)] = p;
    this.version++;
  }

  forEach(fn: (x: number, y: number, z: number, state: string) => void): void {
    for (let y = this.minY; y <= this.maxY; y++)
      for (let z = this.minZ; z < this.minZ + this.D; z++)
        for (let x = this.minX; x < this.minX + this.W; x++) {
          const s = this.get(x, y, z);
          if (s !== AIR) fn(x, y, z, s);
        }
  }

  fillGround(theme: GroundTheme): void {
    for (let z = this.minZ; z < this.minZ + this.D; z++)
      for (let x = this.minX; x < this.minX + this.W; x++) {
        this.set(x, this.minY, z, "minecraft:bedrock");
        for (let y = this.minY + 1; y <= 0; y++) {
          const s = y === 0 ? theme.top : y >= -3 ? theme.under : theme.fill;
          this.set(x, y, z, s);
        }
      }
  }

  clone(): World {
    const w = new World(this.plate);
    this.forEach((x, y, z, s) => { if (s !== DECK) w.set(x, y, z, s); });
    return w;
  }

  toCells(): { palette: string[]; cells: [number, number, number, number][] } {
    const palette: string[] = [];
    const idx = new Map<string, number>();
    const cells: [number, number, number, number][] = [];
    this.forEach((x, y, z, s) => {
      if (s === DECK) return;
      let p = idx.get(s);
      if (p === undefined) { p = palette.length; palette.push(s); idx.set(s, p); }
      cells.push([x, y, z, p]);
    });
    return { palette, cells };
  }

  static fromCells(plate: Plate, data: { palette: string[]; cells: [number, number, number, number][] }): World {
    const w = new World(plate);
    for (const [x, y, z, p] of data.cells) w.set(x, y, z, data.palette[p]);
    return w;
  }
}

export function newAdventure(name: string, author: string, rarity: Rarity, preset: PlatePreset, depth: number, ground: GroundTheme): { adventure: Adventure; world: World } {
  const plate: Plate = { preset: preset.id, ring: preset.ring, opening: preset.opening, depth, height: 16, ground: ground.id };
  const world = new World(plate);
  world.fillGround(ground);
  const adventure: Adventure = {
    format: "earthforge-adventure",
    version: 1,
    meta: { name, author, rarity, description: "" },
    plate,
    blocks: world.toCells(),
    chest: null,
    mobs: [],
    start: [],
    rules: [],
  };
  return { adventure, world };
}

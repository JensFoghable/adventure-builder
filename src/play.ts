import * as THREE from "three";
import { info, mobInfo } from "./blocks";
import { collisionBoxes } from "./mesher";
import { cellHolds, describeWhen } from "./rules";
import { Redstone, explode } from "./sim";
import { Stage, cellBox, chestMesh, mobMesh, raycast } from "./stage";
import { prettyName, shortName } from "./state";
import { Action, Adventure, AIR, DECK, Vec3, World } from "./world";

interface Mob {
  id: string;
  hostile: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  size: [number, number, number];
  obj: THREE.Object3D;
  cooldown: number;
  fuse: number;
  wander: number;
  hurt: number;
}

interface RuleState {
  fired: boolean;
  latched: boolean;
  seen: boolean;
  clearSamples: number;
  samples: number;
  tracked: Set<Mob> | null;
}

const TICK = 1 / 20;
const GRAVITY = 28;

export class Playtest {
  private readonly world: World;
  private readonly redstone: Redstone;
  private readonly mobs: Mob[] = [];
  private readonly player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: -0.3, onGround: false, hp: 20, hurt: 0, fly: false };
  private readonly keys = new Set<string>();
  private readonly rules: RuleState[];
  private chestVisible: boolean;
  private chestObj?: THREE.Object3D;
  private readonly inventory = new Map<string, number>();
  private selected = 0;
  private dirty = true;
  private acc = 0;
  private ticks = 0;
  private last = performance.now();
  private running = true;
  private won = false;
  private readonly highlight = cellBox("#ffffff", 0.9);
  private readonly hud: HTMLElement;
  private readonly onExit: () => void;
  private readonly listeners: [EventTarget, string, EventListener][] = [];
  private messages: { text: string; until: number }[] = [];
  private readonly start = performance.now();

  constructor(private readonly stage: Stage, private readonly adv: Adventure, source: World, hudHost: HTMLElement, onExit: () => void) {
    this.onExit = onExit;
    this.world = source.clone();
    this.redstone = new Redstone(this.world);
    const chest = adv.chest;
    const chestRule = adv.rules.some((r) => r.then.some((a) => "chest" in a));
    this.chestVisible = !!chest && !chestRule;
    if (chest && chestRule) this.world.set(chest.pos[0], chest.pos[1], chest.pos[2], chest.cover || "minecraft:stone");
    for (const a of adv.start) this.apply(a);
    for (const m of adv.mobs) this.spawn(m.id, m.pos, m.yaw);
    this.rules = adv.rules.map(() => ({ fired: false, latched: false, seen: false, clearSamples: 0, samples: 0, tracked: null }));
    this.placePlayer();
    stage.mood("play");
    stage.overlay.clear();
    stage.overlay.add(this.highlight);
    stage.mobs.clear();
    stage.chest.clear();
    for (const m of this.mobs) stage.mobs.add(m.obj);
    this.refreshChest();
    this.hud = document.createElement("div");
    this.hud.className = "hud";
    hudHost.appendChild(this.hud);
    this.bind();
    this.say("Click to grab the mouse, or drag to look around. WASD to walk, Space to jump. Left click mines or hits, right click uses or places. F flies. Esc stops.", 7000);
    requestAnimationFrame(this.frame);
  }

  private placePlayer() {
    const w = this.world;
    let best: Vec3 = [0, 1, 0];
    for (let y = w.maxY; y >= w.minY; y--) {
      const s = w.get(0, y, 0);
      if (s !== AIR && info(s)?.solid) { best = [0.5, y + 1, 0.5]; break; }
    }
    this.player.pos.set(best[0], Math.max(best[1], 1), best[2]);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = Math.PI;
  }

  private on(t: EventTarget, type: string, fn: EventListener) {
    t.addEventListener(type, fn);
    this.listeners.push([t, type, fn]);
  }

  private bind() {
    const el = this.stage.renderer.domElement;
    let drag: { x: number; y: number; moved: boolean; button: number } | null = null;
    let lockTried = false;
    this.on(el, "contextmenu", (e) => e.preventDefault());
    this.on(document, "mousemove", ((e: MouseEvent) => {
      if (document.pointerLockElement === el) {
        this.player.yaw -= e.movementX * 0.0025;
        this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * 0.0025));
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        this.player.yaw -= dx * 0.005;
        this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - dy * 0.005));
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
    }) as EventListener);
    this.on(el, "mousedown", ((e: MouseEvent) => {
      if (document.pointerLockElement === el) {
        if (e.button === 0) this.attackOrMine();
        if (e.button === 2) this.useOrPlace();
        return;
      }
      drag = { x: e.clientX, y: e.clientY, moved: false, button: e.button };
    }) as EventListener);
    this.on(document, "mouseup", ((e: MouseEvent) => {
      if (!drag || document.pointerLockElement === el) { drag = null; return; }
      const d = drag;
      drag = null;
      if (d.moved) return;
      if (!lockTried && e.button === 0 && !e.altKey) {
        lockTried = true;
        try { const r = el.requestPointerLock?.() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { }
        return;
      }
      if (d.button === 0) this.attackOrMine();
      if (d.button === 2) this.useOrPlace();
    }) as EventListener);
    this.on(document, "keydown", ((e: KeyboardEvent) => {
      if (e.code === "Escape") { this.stop(); return; }
      this.keys.add(e.code);
      if (e.code === "KeyF") { this.player.fly = !this.player.fly; this.say(this.player.fly ? "Flying on (F)" : "Flying off (F)"); }
      if (e.code === "KeyR") { this.placePlayer(); this.player.hp = 20; }
      if (/^Digit[1-9]$/.test(e.code)) { this.selected = Number(e.code.slice(5)) - 1; this.dirtyHud(); }
    }) as EventListener);
    this.on(document, "keyup", ((e: KeyboardEvent) => { this.keys.delete(e.code); }) as EventListener);
    this.on(el, "wheel", ((e: WheelEvent) => {
      const n = Math.max(1, this.inventory.size);
      this.selected = (this.selected + (e.deltaY > 0 ? 1 : -1) + n) % n;
      this.dirtyHud();
    }) as EventListener);
  }

  private hudDirty = true;
  private dirtyHud() { this.hudDirty = true; }

  stop() {
    if (!this.running) return;
    this.running = false;
    for (const [t, type, fn] of this.listeners) t.removeEventListener(type, fn);
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.remove();
    this.stage.overlay.clear();
    this.stage.mood("edit");
    this.onExit();
  }

  private say(text: string, ms = 3500) {
    this.messages.push({ text, until: performance.now() + ms });
    this.messages = this.messages.slice(-4);
    this.dirtyHud();
  }

  private spawn(id: string, p: Vec3, yaw = 0) {
    const m = mobInfo(id);
    const mob: Mob = { id, hostile: m.hostile, pos: new THREE.Vector3(p[0], p[1], p[2]), vel: new THREE.Vector3(), yaw, hp: id.endsWith("minecart") ? Infinity : m.hostile ? 20 : 10, size: m.size, obj: mobMesh(id, p, yaw), cooldown: 0, fuse: 0, wander: 0, hurt: 0 };
    this.mobs.push(mob);
    this.stage.mobs.add(mob.obj);
  }

  private apply(a: Action) {
    if ("chest" in a) {
      if (this.adv.chest) {
        const [x, y, z] = this.adv.chest.pos;
        this.world.set(x, y, z, AIR);
        this.chestVisible = true;
        this.refreshChest();
        this.say("The adventure chest has appeared!", 5000);
      }
    } else if ("setBlocks" in a) {
      for (const c of a.setBlocks.cells) this.world.set(c.pos[0], c.pos[1], c.pos[2], c.block);
    } else if ("summon" in a) {
      this.spawn(a.summon.entity, a.summon.pos, 0);
    } else if ("sound" in a) {
      playCue(a.sound.sound, a.sound.volume ?? 1, a.sound.pitch ?? 1);
    }
    this.dirty = true;
  }

  private refreshChest() {
    this.stage.chest.clear();
    this.chestObj = undefined;
    if (this.chestVisible && this.adv.chest) {
      this.chestObj = chestMesh(this.adv.chest.pos, this.adv.meta.rarity, false);
      this.stage.chest.add(this.chestObj);
    }
  }

  private solid(x: number, y: number, z: number): THREE.Box3[] {
    const s = this.world.get(x, y, z);
    if (this.chestVisible && this.adv.chest && x === this.adv.chest.pos[0] && y === this.adv.chest.pos[1] && z === this.adv.chest.pos[2]) return [new THREE.Box3(new THREE.Vector3(x + 0.0625, y, z + 0.0625), new THREE.Vector3(x + 0.9375, y + 0.875, z + 0.9375))];
    if (!this.world.inside(x, y, z)) {
      if (y < this.world.minY) return [new THREE.Box3(new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y + 1, z + 1))];
      const inRing = x >= this.world.minX && x < this.world.minX + this.world.W && z >= this.world.minZ && z < this.world.minZ + this.world.D;
      return inRing ? [] : [new THREE.Box3(new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y + 1, z + 1))];
    }
    if (s === AIR) return [];
    return collisionBoxes(s, this.world, x, y, z).map(([a, b, c, d, e, f]) => new THREE.Box3(new THREE.Vector3(x + a, y + b, z + c), new THREE.Vector3(x + d, y + e, z + f)));
  }

  private move(pos: THREE.Vector3, vel: THREE.Vector3, half: number, height: number, dt: number): boolean {
    let onGround = false;
    for (const axis of ["y", "x", "z"] as const) {
      const delta = vel[axis] * dt;
      if (!delta) continue;
      pos[axis] += delta;
      const box = new THREE.Box3(new THREE.Vector3(pos.x - half, pos.y, pos.z - half), new THREE.Vector3(pos.x + half, pos.y + height, pos.z + half));
      for (let x = Math.floor(box.min.x); x <= Math.floor(box.max.x); x++)
        for (let y = Math.floor(box.min.y); y <= Math.floor(box.max.y); y++)
          for (let z = Math.floor(box.min.z); z <= Math.floor(box.max.z); z++)
            for (const b of this.solid(x, y, z)) {
              if (!b.intersectsBox(box)) continue;
              const overlap = axis === "x" ? (delta > 0 ? box.max.x - b.min.x : b.max.x - box.min.x) : axis === "y" ? (delta > 0 ? box.max.y - b.min.y : b.max.y - box.min.y) : (delta > 0 ? box.max.z - b.min.z : b.max.z - box.min.z);
              if (overlap <= 0 || overlap > Math.abs(delta) + 0.6) continue;
              if (axis === "y" && delta < 0) onGround = true;
              pos[axis] -= Math.sign(delta) * (overlap + 1e-4);
              vel[axis] = 0;
              box.min[axis] = axis === "y" ? pos.y : pos[axis] - half;
              box.max[axis] = axis === "y" ? pos.y + height : pos[axis] + half;
            }
    }
    return onGround;
  }

  private stepUp(pos: THREE.Vector3, vel: THREE.Vector3, half: number, height: number, dt: number): boolean {
    const before = pos.clone();
    const v = vel.clone();
    const ground = this.move(pos, vel, half, height, dt);
    if ((Math.abs(v.x) > 0.01 && vel.x === 0) || (Math.abs(v.z) > 0.01 && vel.z === 0)) {
      const tryPos = before.clone();
      tryPos.y += 0.6;
      const box = new THREE.Box3(new THREE.Vector3(tryPos.x - half, tryPos.y, tryPos.z - half), new THREE.Vector3(tryPos.x + half, tryPos.y + height, tryPos.z + half));
      if (!this.collides(box)) {
        const tv = new THREE.Vector3(v.x, 0, v.z);
        this.move(tryPos, tv, half, height, dt);
        const down = new THREE.Vector3(0, -0.6 / dt, 0);
        this.move(tryPos, down, half, height, dt);
        if (tryPos.y <= before.y + 0.6 && (Math.abs(tryPos.x - before.x) > Math.abs(pos.x - before.x) + 0.001 || Math.abs(tryPos.z - before.z) > Math.abs(pos.z - before.z) + 0.001)) {
          pos.copy(tryPos);
          return true;
        }
      }
    }
    return ground;
  }

  private collides(box: THREE.Box3): boolean {
    for (let x = Math.floor(box.min.x); x <= Math.floor(box.max.x); x++)
      for (let y = Math.floor(box.min.y); y <= Math.floor(box.max.y); y++)
        for (let z = Math.floor(box.min.z); z <= Math.floor(box.max.z); z++)
          for (const b of this.solid(x, y, z)) if (b.intersectsBox(box)) return true;
    return false;
  }

  private eye(): THREE.Vector3 {
    return this.player.pos.clone().add(new THREE.Vector3(0, 1.62, 0));
  }

  private look(): THREE.Vector3 {
    const { yaw, pitch } = this.player;
    return new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).normalize();
  }

  private target() {
    const o = this.eye(), d = this.look();
    const hit = raycast(this.world, o, d, 5, (x, y, z) => {
      const s = this.world.get(x, y, z);
      if (this.chestVisible && this.adv.chest && x === this.adv.chest.pos[0] && y === this.adv.chest.pos[1] && z === this.adv.chest.pos[2]) return true;
      return s !== AIR && s !== DECK && shortName(s) !== "water";
    });
    let mob: Mob | null = null;
    let md = hit ? hit.dist : 5;
    const ray = new THREE.Ray(o, d);
    for (const m of this.mobs) {
      const [w, h, dd] = m.size;
      const box = new THREE.Box3(new THREE.Vector3(m.pos.x - w / 2, m.pos.y, m.pos.z - dd / 2), new THREE.Vector3(m.pos.x + w / 2, m.pos.y + h, m.pos.z + dd / 2));
      const p = ray.intersectBox(box, new THREE.Vector3());
      if (p) { const dist = p.distanceTo(o); if (dist < md) { md = dist; mob = m; } }
    }
    return { hit: mob ? null : hit, mob };
  }

  private attackOrMine() {
    const { hit, mob } = this.target();
    if (mob) {
      mob.hp -= 5;
      mob.hurt = 0.3;
      const push = this.look().setY(0).normalize().multiplyScalar(6);
      mob.vel.add(push).setY(5);
      if (mob.hp <= 0) this.kill(mob);
      return;
    }
    if (!hit) return;
    const [x, y, z] = hit.cell;
    if (this.chestVisible && this.adv.chest && x === this.adv.chest.pos[0] && y === this.adv.chest.pos[1] && z === this.adv.chest.pos[2]) {
      this.win();
      return;
    }
    const s = this.world.get(x, y, z);
    if (!this.world.editable(x, y, z) || shortName(s) === "bedrock") { this.say("That block cannot be mined."); return; }
    const b = info(s);
    this.world.set(x, y, z, AIR);
    if (b?.shape === "door") {
      const other = s.includes("half=upper") ? y - 1 : y + 1;
      if (info(this.world.get(x, other, z))?.shape === "door") this.world.set(x, other, z, AIR);
    }
    const item = shortName(s) === "grass_block" ? "minecraft:dirt" : b ? b.name : s;
    if (b && b.shape !== "liquid") this.inventory.set(item, (this.inventory.get(item) ?? 0) + 1);
    this.dirty = true;
    this.dirtyHud();
  }

  private useOrPlace() {
    const { hit } = this.target();
    if (!hit) return;
    const [x, y, z] = hit.cell;
    if (!this.keys.has("ShiftLeft") && this.redstone.use(x, y, z)) { this.dirty = true; return; }
    const items = [...this.inventory.keys()];
    const item = items[this.selected];
    if (!item) return;
    const [nx, ny, nz] = [x + hit.normal[0], y + hit.normal[1], z + hit.normal[2]];
    if (!this.world.editable(nx, ny, nz) || this.world.get(nx, ny, nz) !== AIR) return;
    const box = new THREE.Box3(new THREE.Vector3(this.player.pos.x - 0.3, this.player.pos.y, this.player.pos.z - 0.3), new THREE.Vector3(this.player.pos.x + 0.3, this.player.pos.y + 1.8, this.player.pos.z + 0.3));
    if (box.intersectsBox(new THREE.Box3(new THREE.Vector3(nx, ny, nz), new THREE.Vector3(nx + 1, ny + 1, nz + 1))) && info(item)?.solid) return;
    this.world.set(nx, ny, nz, item);
    const left = (this.inventory.get(item) ?? 1) - 1;
    if (left <= 0) this.inventory.delete(item); else this.inventory.set(item, left);
    this.dirty = true;
    this.dirtyHud();
  }

  private kill(mob: Mob) {
    const i = this.mobs.indexOf(mob);
    if (i >= 0) this.mobs.splice(i, 1);
    this.stage.mobs.remove(mob.obj);
    this.say(`${prettyName(mob.id)} defeated`, 2000);
  }

  private win() {
    if (this.won) return;
    this.won = true;
    this.chestVisible = false;
    this.refreshChest();
    const secs = Math.round((performance.now() - this.start) / 1000);
    this.say(`You opened the adventure chest in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}! Press Esc to go back to building.`, 60000);
  }

  private sampleRules() {
    this.adv.rules.forEach((rule, i) => {
      const st = this.rules[i];
      if (st.fired) return;
      let ok = true;
      const b = rule.when.blocks;
      if (b) {
        const holding = b.cells.filter((c) => cellHolds(this.world, c)).length;
        const pass = holding >= (b.min ?? b.cells.length);
        if (b.latch && pass) st.latched = true;
        ok = ok && (b.latch ? st.latched : pass);
      }
      const mc = rule.when.mobsCleared;
      if (mc) {
        st.samples++;
        let hostile = this.mobs.filter((m) => m.hostile);
        if (mc !== true) {
          const [a, c] = mc.within;
          const lo = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2])], hi = [Math.max(a[0], c[0]) + 1, Math.max(a[1], c[1]) + 1, Math.max(a[2], c[2]) + 1];
          if (!st.tracked) {
            const inside = hostile.filter((m) => m.pos.x >= lo[0] && m.pos.x < hi[0] && m.pos.y >= lo[1] && m.pos.y < hi[1] && m.pos.z >= lo[2] && m.pos.z < hi[2]);
            if (inside.length) st.tracked = new Set(inside);
          }
          hostile = st.tracked ? hostile.filter((m) => st.tracked!.has(m)) : [];
        }
        if (hostile.length) { st.seen = true; st.clearSamples = 0; }
        else if (st.seen) st.clearSamples++;
        const cleared = (st.seen && st.clearSamples >= 2) || (!st.seen && st.samples >= 240);
        ok = ok && cleared;
      }
      if (ok) {
        st.fired = true;
        for (const a of rule.then) this.apply(a);
        this.dirtyHud();
      }
    });
  }

  private tick() {
    this.ticks++;
    const occupied = new Set<string>();
    const mark = (p: THREE.Vector3) => occupied.add(`${Math.floor(p.x)},${Math.floor(p.y + 0.05)},${Math.floor(p.z)}`);
    mark(this.player.pos);
    for (const m of this.mobs) mark(m.pos);
    const before = this.world.version;
    this.redstone.tick(occupied);
    if (this.world.version !== before) this.dirty = true;
    if (this.ticks > 20 && this.ticks % 5 === 0) this.sampleRules();
  }

  private physics(dt: number) {
    const p = this.player;
    const fwd = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const wish = new THREE.Vector3();
    if (this.keys.has("KeyW")) wish.add(fwd);
    if (this.keys.has("KeyS")) wish.sub(fwd);
    if (this.keys.has("KeyD")) wish.add(right);
    if (this.keys.has("KeyA")) wish.sub(right);
    if (wish.lengthSq()) wish.normalize().multiplyScalar(this.keys.has("ShiftLeft") && !p.fly ? 1.6 : this.keys.has("ControlLeft") ? 6 : 4.3);
    const inWater = shortName(this.world.get(Math.floor(p.pos.x), Math.floor(p.pos.y + 0.4), Math.floor(p.pos.z))) === "water";
    const onLadder = ["ladder", "vine"].includes(shortName(this.world.get(Math.floor(p.pos.x), Math.floor(p.pos.y + 0.2), Math.floor(p.pos.z))));
    p.vel.x = wish.x;
    p.vel.z = wish.z;
    if (p.fly) {
      p.vel.y = this.keys.has("Space") ? 6 : this.keys.has("ShiftLeft") ? -6 : 0;
    } else if (inWater) {
      p.vel.y = this.keys.has("Space") ? 3 : Math.max(p.vel.y - 10 * dt, -2);
    } else if (onLadder) {
      p.vel.y = this.keys.has("Space") || this.keys.has("KeyW") ? 2.5 : -1.5;
    } else {
      p.vel.y -= GRAVITY * dt;
      if (this.keys.has("Space") && p.onGround) p.vel.y = 8.4;
    }
    p.vel.y = Math.max(p.vel.y, -40);
    const fallSpeed = p.vel.y;
    p.onGround = this.stepUp(p.pos, p.vel, 0.3, 1.8, dt);
    if (p.onGround && fallSpeed < -15 && !inWater) this.damage(Math.floor((-fallSpeed - 13) / 2));
    if (p.pos.y < this.world.minY - 10) this.placePlayer();
    p.hurt = Math.max(0, p.hurt - dt);

    for (const m of [...this.mobs]) this.mobAi(m, dt);
  }

  private damage(n: number) {
    if (n <= 0 || this.won) return;
    this.player.hp -= n;
    this.player.hurt = 0.3;
    this.dirtyHud();
    if (this.player.hp <= 0) {
      this.say("You died. Back to the start. Mobs and blocks stay as they are.", 4000);
      this.player.hp = 20;
      this.placePlayer();
    }
  }

  private mobAi(m: Mob, dt: number) {
    const toPlayer = this.player.pos.clone().sub(m.pos);
    const dist = toPlayer.length();
    let speed = 0;
    let dir = new THREE.Vector3();
    if (m.hostile && dist < 14) {
      dir = toPlayer.clone().setY(0).normalize();
      speed = m.id.endsWith("skeleton") || m.id.endsWith("stray") || m.id.endsWith("witch") ? (dist < 6 ? -1.5 : 2.2) : m.id.endsWith("silverfish") || m.id.endsWith("spider") ? 3 : 2.3;
      m.yaw = Math.atan2(dir.x, dir.z);
    } else if (!m.id.endsWith("minecart")) {
      m.wander -= dt;
      if (m.wander <= 0) { m.wander = 2 + Math.random() * 4; m.yaw = Math.random() < 0.4 ? m.yaw : Math.random() * Math.PI * 2; }
      if (m.wander > 1.5) { dir.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)); speed = 1; }
    }
    m.vel.x = m.vel.x * 0.8 + dir.x * speed * 0.2;
    m.vel.z = m.vel.z * 0.8 + dir.z * speed * 0.2;
    const inWater = shortName(this.world.get(Math.floor(m.pos.x), Math.floor(m.pos.y + 0.3), Math.floor(m.pos.z))) === "water";
    m.vel.y = inWater ? (m.id.endsWith("squid") ? 0 : 1.5) : m.vel.y - GRAVITY * dt;
    const wasX = m.vel.x, wasZ = m.vel.z;
    const ground = this.stepUp(m.pos, m.vel, m.size[0] / 2, m.size[1], dt);
    if (ground && speed > 0 && ((Math.abs(wasX) > 0.2 && m.vel.x === 0) || (Math.abs(wasZ) > 0.2 && m.vel.z === 0))) m.vel.y = 7.5;
    m.cooldown = Math.max(0, m.cooldown - dt);
    m.hurt = Math.max(0, m.hurt - dt);
    if (m.hostile && !this.won) {
      if (m.id.endsWith("creeper")) {
        if (dist < 3) m.fuse += dt; else m.fuse = Math.max(0, m.fuse - dt);
        m.obj.scale.setScalar(1 + m.fuse * 0.15);
        if (m.fuse > 1.5) {
          const n = explode(this.world, m.pos.x, m.pos.y + 0.8, m.pos.z, 2.6, (x, y, z) => !!this.adv.chest && this.chestVisible && x === this.adv.chest.pos[0] && y === this.adv.chest.pos[1] && z === this.adv.chest.pos[2]);
          if (dist < 4) this.damage(Math.round(14 * (1 - dist / 4)));
          this.say(`Boom! A creeper blew up ${n} blocks.`);
          this.dirty = true;
          this.kill(m);
          return;
        }
      } else if (m.id.endsWith("skeleton") || m.id.endsWith("stray") || m.id.endsWith("witch")) {
        if (dist < 12 && m.cooldown === 0 && this.canSee(m)) { m.cooldown = 1.6; this.damage(2); }
      } else if (dist < 1.4 && Math.abs(toPlayer.y) < 1.5 && m.cooldown === 0) {
        m.cooldown = 1;
        this.damage(m.id.endsWith("iron_golem") ? 7 : 3);
        this.player.vel.add(toPlayer.clone().setY(0).normalize().multiplyScalar(5)).setY(4);
      }
    }
    m.obj.position.copy(m.pos);
    m.obj.rotation.y = m.yaw;
    m.obj.visible = m.hurt <= 0 || Math.floor(m.hurt * 20) % 2 === 0;
  }

  private canSee(m: Mob): boolean {
    const from = m.pos.clone().add(new THREE.Vector3(0, m.size[1] * 0.85, 0));
    const to = this.eye();
    const d = to.clone().sub(from);
    const len = d.length();
    const hit = raycast(this.world, from, d.normalize(), len, (x, y, z) => !!info(this.world.get(x, y, z))?.opaque);
    return !hit;
  }

  private frame = () => {
    if (!this.running) return;
    const now = performance.now();
    let dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    while (this.acc >= TICK) { this.tick(); this.acc -= TICK; }
    const steps = Math.ceil(dt / 0.02);
    for (let i = 0; i < steps; i++) this.physics(dt / steps);
    dt = 0;
    if (this.dirty) { this.stage.rebuild(this.world, null, 0.12); this.dirty = false; }
    const cam = this.stage.camera;
    cam.position.copy(this.eye());
    cam.lookAt(this.eye().add(this.look()));
    const { hit, mob } = this.target();
    this.highlight.visible = !!hit && !mob;
    if (hit) this.highlight.position.set(hit.cell[0] + 0.5, hit.cell[1] + 0.5, hit.cell[2] + 0.5);
    if (this.chestObj) this.chestObj.rotation.y = Math.sin(now / 600) * 0.05;
    this.updateHud(now);
    this.stage.render();
    requestAnimationFrame(this.frame);
  };

  private updateHud(now: number) {
    const before = this.messages.length;
    this.messages = this.messages.filter((m) => m.until > now);
    if (!this.hudDirty && before === this.messages.length && this.ticks % 10 !== 0) return;
    this.hudDirty = false;
    const hearts = Array.from({ length: 10 }, (_, i) => `<span class="heart ${this.player.hp >= (i + 1) * 2 ? "full" : this.player.hp >= i * 2 + 1 ? "half" : "empty"}"></span>`).join("");
    const items = [...this.inventory.entries()].slice(0, 9).map(([n, c], i) => `<div class="slot ${i === this.selected ? "sel" : ""}"><img src="${this.stage.atlas.swatch(shortName(n))}" alt=""><b>${c}</b></div>`).join("");
    const rules = this.adv.rules.map((r, i) => `<li class="${this.rules[i].fired ? "done" : ""}">${this.rules[i].fired ? "✓" : "…"} ${escape(r.id)}: ${escape(describeWhen(r))}</li>`).join("");
    const hostile = this.mobs.filter((m) => m.hostile).length;
    this.hud.innerHTML = `
      <div class="cross"></div>
      <div class="hud-top"><button class="hud-exit" type="button">Stop test (Esc)</button><span>${hostile} hostile left · ${this.chestVisible ? "chest visible" : this.won ? "chest opened" : "chest hidden"}</span></div>
      <ul class="hud-rules">${rules || "<li>No rules. Find the chest and mine it.</li>"}</ul>
      <div class="hud-msgs">${this.messages.map((m) => `<p>${escape(m.text)}</p>`).join("")}</div>
      <div class="hud-bottom"><div class="hearts ${this.player.hurt > 0 ? "hurt" : ""}">${hearts}</div><div class="hotbar">${items || '<span class="empty-bar">Mined blocks show up here</span>'}</div></div>`;
    this.hud.querySelector<HTMLButtonElement>(".hud-exit")!.onclick = () => this.stop();
  }
}

function escape(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

let audio: AudioContext | null = null;

function playCue(id: string, volume: number, pitch: number) {
  try {
    audio ??= new AudioContext();
    const ctx = audio, t = ctx.currentTime;
    const tones: [number, number, OscillatorType][] =
      id.includes("levelup") ? [[523, 0, "triangle"], [659, 0.09, "triangle"], [784, 0.18, "triangle"], [1047, 0.27, "triangle"]]
      : id.includes("explode") ? [[60, 0, "sawtooth"], [45, 0.04, "square"], [35, 0.1, "sawtooth"]]
      : id.includes("pling") ? [[1319, 0, "sine"]]
      : id.includes("creeper") ? [[2200, 0, "sawtooth"], [1800, 0.1, "sawtooth"]]
      : id.includes("zombie") ? [[110, 0, "sawtooth"], [92, 0.25, "sawtooth"]]
      : id.includes("iron_door") ? [[180, 0, "square"], [140, 0.08, "square"]]
      : [[90, 0, "square"], [70, 0.05, "sawtooth"]];
    for (const [f, at, type] of tones) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f * pitch, t + at);
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(0.18 * Math.min(1, volume), t + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + (id.includes("levelup") ? 0.22 : 0.3));
      o.connect(g).connect(ctx.destination);
      o.start(t + at);
      o.stop(t + at + 0.35);
    }
  } catch {
    // no audio in this browser
  }
}

import * as THREE from "three";
import { RARITY_COLOR, Rarity, mobInfo } from "./blocks";
import { buildMesh, deckGeometry } from "./mesher";
import { HORIZON, makeSky } from "./sky";
import { Atlas } from "./textures";
import { AIR, DECK, MobPlacement, Vec3, World } from "./world";

export interface Hit {
  cell: Vec3;
  normal: Vec3;
  dist: number;
}

export function raycast(world: World, origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, solidAt: (x: number, y: number, z: number) => boolean): Hit | null {
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
  const tdx = sx ? Math.abs(1 / dir.x) : Infinity, tdy = sy ? Math.abs(1 / dir.y) : Infinity, tdz = sz ? Math.abs(1 / dir.z) : Infinity;
  let tx = sx ? ((sx > 0 ? x + 1 - origin.x : origin.x - x) * tdx) : Infinity;
  let ty = sy ? ((sy > 0 ? y + 1 - origin.y : origin.y - y) * tdy) : Infinity;
  let tz = sz ? ((sz > 0 ? z + 1 - origin.z : origin.z - z) * tdz) : Infinity;
  let normal: Vec3 = [0, 0, 0];
  let t = 0;
  for (let i = 0; i < 512 && t <= maxDist; i++) {
    if (world.inside(x, y, z) && solidAt(x, y, z)) return { cell: [x, y, z], normal, dist: t };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; normal = [-sx, 0, 0]; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; normal = [0, -sy, 0]; }
    else { z += sz; t = tz; tz += tdz; normal = [0, 0, -sz]; }
  }
  return null;
}

const SUN = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(46), THREE.MathUtils.degToRad(-45));

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly atlas = new Atlas();
  readonly solidMat: THREE.MeshLambertMaterial;
  readonly waterMat: THREE.MeshLambertMaterial;
  readonly sun = new THREE.DirectionalLight("#fff3e0", 3.4);
  readonly fill = new THREE.HemisphereLight("#dfeaff", "#b5a68c", 0.95);
  readonly sky = makeSky(SUN);
  readonly deckMat: THREE.MeshBasicMaterial;
  readonly glowMat: THREE.MeshBasicMaterial;
  private solid?: THREE.Mesh;
  private water?: THREE.Mesh;
  private glow?: THREE.Mesh;
  private deck?: THREE.Mesh;
  readonly overlay = new THREE.Group();
  readonly mobs = new THREE.Group();
  readonly chest = new THREE.Group();

  constructor(readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sky, this.sun, this.sun.target, this.fill);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 500);
    this.mood("edit");
    this.solidMat = new THREE.MeshLambertMaterial({ map: this.atlas.texture, vertexColors: true, alphaTest: 0.35 });
    this.waterMat = new THREE.MeshLambertMaterial({ map: this.atlas.texture, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false });
    this.glowMat = new THREE.MeshBasicMaterial({ map: this.atlas.texture, vertexColors: true, alphaTest: 0.35 });
    this.deckMat = new THREE.MeshBasicMaterial({ color: "#3a4250", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.scene.add(this.overlay, this.mobs, this.chest);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    this.resize();
  }

  mood(kind: "edit" | "play"): void {
    this.scene.fog = new THREE.Fog(HORIZON, kind === "edit" ? 90 : 70, 260);
  }

  resize(): void {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  rebuild(world: World, cutY: number | null, deckOpacity = 0.35): void {
    for (const m of [this.solid, this.water, this.glow, this.deck]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    const parts = buildMesh(world, this.atlas, cutY);
    this.solid = new THREE.Mesh(parts.solid, this.solidMat);
    this.water = new THREE.Mesh(parts.water, this.waterMat);
    this.glow = new THREE.Mesh(parts.glow, this.glowMat);
    this.solid.castShadow = this.solid.receiveShadow = true;
    this.glow.castShadow = true;
    this.water.receiveShadow = true;
    this.scene.add(this.solid, this.water, this.glow);
    this.aimSun(world);
    this.deckMat.opacity = deckOpacity;
    if (cutY === null || cutY >= 0) {
      this.deck = new THREE.Mesh(deckGeometry(world), this.deckMat);
      this.scene.add(this.deck);
    } else this.deck = undefined;
  }

  private aimSun(world: World): void {
    const r = Math.hypot(world.W, world.D, world.H) / 2 + 2;
    this.sun.target.position.set(world.minX + world.W / 2, (world.minY + world.maxY) / 2, world.minZ + world.D / 2);
    this.sun.position.copy(SUN).multiplyScalar(r * 2).add(this.sun.target.position);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 0.5;
    c.far = r * 4;
    c.updateProjectionMatrix();
  }

  showMobs(mobs: MobPlacement[], cutY: number | null): void {
    this.mobs.clear();
    for (const m of mobs) {
      if (cutY !== null && m.pos[1] > cutY + 1) continue;
      this.mobs.add(mobMesh(m.id, m.pos, m.yaw));
    }
  }

  showChest(pos: Vec3 | null, rarity: Rarity, hidden: boolean): void {
    this.chest.clear();
    if (!pos) return;
    this.chest.add(chestMesh(pos, rarity, hidden));
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}

export function mobMesh(id: string, pos: Vec3, yaw: number): THREE.Object3D {
  const m = mobInfo(id);
  const [w, h, d] = m.size;
  const g = new THREE.Group();
  const color = new THREE.Color(m.color);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.62, d), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  body.position.y = h * 0.31;
  const head = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, 0.5), Math.min(h * 0.38, 0.5), Math.min(d, 0.5)), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.15), toneMapped: false }));
  head.position.set(0, h * 0.62 + Math.min(h * 0.19, 0.25), d * 0.3);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, 0.5) * 0.7, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: m.hostile ? "#e02020" : "#111", toneMapped: false }));
  eyes.position.set(0, head.position.y + 0.05, head.position.z + Math.min(d, 0.5) / 2 + 0.01);
  g.add(body, head, eyes);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color: m.hostile ? "#ff4040" : "#ffffff", transparent: true, opacity: 0.35, toneMapped: false }));
  edge.position.y = h / 2;
  g.add(edge);
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.y = yaw;
  g.userData.mob = id;
  return g;
}

export function chestMesh(pos: Vec3, rarity: Rarity, hidden: boolean): THREE.Object3D {
  const g = new THREE.Group();
  const color = new THREE.Color(RARITY_COLOR[rarity]);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.875, 0.75, 0.875), new THREE.MeshBasicMaterial({ color, transparent: hidden, opacity: hidden ? 0.45 : 1, toneMapped: false }));
  box.position.y = 0.375;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.7), transparent: hidden, opacity: hidden ? 0.45 : 1, toneMapped: false }));
  lid.position.y = 0.62;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.05), new THREE.MeshBasicMaterial({ color: "#f5e27a", toneMapped: false }));
  lock.position.set(0, 0.5, 0.45);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: hidden ? 0.9 : 0, toneMapped: false }));
  edges.position.y = 0.5;
  g.add(box, lid, lock, edges);
  g.position.set(pos[0] + 0.5, pos[1], pos[2] + 0.5);
  return g;
}

export function cellBox(color: string, opacity = 1, grow = 0.004): THREE.LineSegments {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1 + grow * 2, 1 + grow * 2, 1 + grow * 2)), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, toneMapped: false }));
  l.renderOrder = 10;
  return l;
}

export function solidForPick(world: World, cutY: number | null) {
  return (x: number, y: number, z: number) => {
    if (cutY !== null && y > cutY) return false;
    const s = world.get(x, y, z);
    return s !== AIR && s !== DECK;
  };
}

import { build } from "esbuild";
const src = `
import { emberdeepKeep } from "./src/showcase";
import { cellHolds } from "./src/rules";
import { info } from "./src/blocks";
const { adventure: adv, world } = emberdeepKeep();
const AIR = "minecraft:air";
const passable = (x, y, z) => { const s = world.get(x, y, z); if (s === AIR) return true; if (s === "deck" || !world.inside(x, y, z)) return false; const b = info(s); return !!b && !b.solid && !s.includes("lava"); };
const ladder = (x, y, z) => world.get(x, y, z).includes("ladder");
const standable = (x, y, z) => { const s = world.get(x, y - 1, z); return s === "deck" || (s !== AIR && !!info(s)?.solid) || ladder(x, y, z) || ladder(x, y - 1, z); };
function reach(start) {
  const seen = new Set([start.join(",")]), q = [start];
  while (q.length) {
    const [x, y, z] = q.shift();
    const push = (p) => { const k = p.join(","); if (!seen.has(k)) { seen.add(k); q.push(p); } };
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, nz = z + dz;
      if (passable(nx, y, nz) && passable(nx, y + 1, nz)) {
        let ny = y, fall = 0;
        while (!standable(nx, ny, nz) && passable(nx, ny - 1, nz) && fall < 30) { ny--; fall++; }
        if (standable(nx, ny, nz) && fall <= 4) push([nx, ny, nz]);
      } else if (passable(nx, y + 1, nz) && passable(nx, y + 2, nz) && passable(x, y + 2, z) && standable(nx, y + 1, nz)) push([nx, y + 1, nz]);
    }
    if (ladder(x, y, z) || ladder(x, y + 1, z)) { if (passable(x, y + 1, z) && passable(x, y + 2, z)) push([x, y + 1, z]); }
    if ((ladder(x, y - 1, z) || ladder(x, y, z)) && passable(x, y - 1, z)) push([x, y - 1, z]);
  }
  return seen;
}
const can = (set, p) => set.has(p.join(","));
const start = [2, 1, 2];
const log = [];
const R = Object.fromEntries(adv.rules.map((r) => [r.id, r]));
const holds = (r) => (r.when.blocks?.cells ?? []).every((c) => cellHolds(world, c));
const apply = (r) => { for (const a of r.then) if ("setBlocks" in a) for (const c of a.setBlocks.cells) world.set(...c.pos, c.block); };
const ch = adv.chest.pos;
world.set(...ch, adv.chest.cover);
let reachable = reach(start);
const near = (p) => [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0],[0,1,0],[0,-2,0],[1,-1,0],[-1,-1,0],[0,-1,1],[0,-1,-1]].some(([dx,dy,dz]) => can(reachable, [p[0]+dx, p[1]+dy, p[2]+dz]));
log.push(["stage0 gatehouse floor reachable", can(reachable, [-3, -7, -2])]);
log.push(["stage0 both levers in reach", R.portcullis.when.blocks.cells.map((c) => near(c.pos))]);
log.push(["stage0 cavern reachable (should be false)", can(reachable, [2, -14, -1])]);
for (const c of R.portcullis.when.blocks.cells) world.set(...c.pos, world.get(...c.pos).replace("powered=false", "powered=true"));
log.push(["portcullis holds", holds(R.portcullis)]); apply(R.portcullis);
reachable = reach(start);
log.push(["stage1 cavern dais reachable", can(reachable, [2, -14, -1])]);
log.push(["stage1 seals in reach", R.seals.when.blocks.cells.map((c) => near(c.pos))]);
log.push(["stage1 vault floor reachable (should be false)", can(reachable, [-2, -18, 1])]);
log.push(["seals hold before mining (should be false)", holds(R.seals)]);
{ const lv = R.vault.when.blocks.cells[0].pos, was = world.get(...lv); world.set(...lv, was.replace("powered=false", "powered=true")); log.push(["vault holds with seals intact and lever on (should be false)", holds(R.vault)]); world.set(...lv, was); }
for (const c of R.seals.when.blocks.cells) world.set(...c.pos, AIR);
log.push(["seals hold", holds(R.seals)]); apply(R.seals);
reachable = reach(start);
log.push(["stage2 vault floor reachable", can(reachable, [-2, -18, 1])]);
log.push(["stage2 vault lever in reach", near(R.vault.when.blocks.cells[0].pos)]);
log.push(["stage2 chest cell next to reachable", near(ch)]);
world.set(...R.vault.when.blocks.cells[0].pos, world.get(...R.vault.when.blocks.cells[0].pos).replace("powered=false", "powered=true"));
log.push(["vault blocks hold (plus mobsCleared on server)", holds(R.vault)]);
console.log(log.map((l) => JSON.stringify(l)).join(" ~~ "));
`;
const out = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "node", format: "esm", loader: { ".json": "json" } });
await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

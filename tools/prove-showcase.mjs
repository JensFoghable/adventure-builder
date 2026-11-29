import { build } from "esbuild";
const src = `
import { emberdeepKeep, EMBERDEEP } from "./src/showcase";
import { cellHolds } from "./src/rules";
import { info } from "./src/blocks";
for (const ring of [20, 16]) {
const { adventure: adv, world } = emberdeepKeep(ring);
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
const start = [6, 1, 0];
const log = ["ring " + ring];
const R = Object.fromEntries(adv.rules.map((r) => [r.id, r]));
const holds = (r) => { const b = r.when.blocks; if (!b) return true; const n = b.cells.filter((c) => cellHolds(world, c)).length; return n >= (b.min ?? b.cells.length); };
const apply = (r) => { for (const a of r.then) if ("setBlocks" in a) for (const c of a.setBlocks.cells) world.set(...c.pos, c.block); };
const on = (p) => world.set(...p, world.get(...p).replace("powered=false", "powered=true"));
const ch = adv.chest.pos;
world.set(...ch, adv.chest.cover);
let reachable = reach(start);
const near = (p) => [[0,0,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0],[0,1,0],[0,-2,0],[1,-1,0],[-1,-1,0],[0,-1,1],[0,-1,-1]].some(([dx,dy,dz]) => can(reachable, [p[0]+dx, p[1]+dy, p[2]+dz]));
log.push(["0 levers in reach", R.glass.when.blocks.cells.map((c) => near(c.pos))]);
log.push(["0 ledge reachable", can(reachable, [0, -1, -5])]);
log.push(["0 chamber reachable (want false)", can(reachable, [-1, -8, -1])]);
log.push(["alarm quiet at start (want false)", holds(R.alarm)]);
{ const g = R.glass.then[0].setBlocks.cells[10].pos, was = world.get(...g); world.set(...g, AIR); log.push(["alarm when glass is broken by hand", holds(R.alarm)]); world.set(...g, was); }
R.glass.when.blocks.cells.forEach((c) => on(c.pos));
log.push(["glass holds", holds(R.glass)]); apply(R.glass);
log.push(["alarm after the levers opened the glass (want false)", holds(R.alarm)]);
reachable = reach(start);
log.push(["1 chamber reachable", can(reachable, [-1, -8, -1])]);
log.push(["1 seals in reach", R.seals.when.blocks.cells.map((c) => near(c.pos))]);
log.push(["1 vault reachable (want false)", can(reachable, [-2, -12, -1])]);
{ const lv = EMBERDEEP.vaultLever, was = world.get(...lv); on(lv); log.push(["vault holds with seals intact (want false)", holds(R.vault)]); world.set(...lv, was); }
R.seals.when.blocks.cells.forEach((c) => world.set(...c.pos, AIR));
log.push(["seals hold", holds(R.seals)]); apply(R.seals);
reachable = reach(start);
log.push(["2 vault reachable", can(reachable, [-2, -12, -1])]);
log.push(["2 vault lever in reach", near(EMBERDEEP.vaultLever)]);
log.push(["2 chest in reach", near(ch)]);
on(EMBERDEEP.vaultLever);
log.push(["vault blocks hold", holds(R.vault)]);
console.log(log.map((l) => JSON.stringify(l)).join(" ~~ "));
}
`;
const out = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "node", format: "esm", loader: { ".json": "json" } });
await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

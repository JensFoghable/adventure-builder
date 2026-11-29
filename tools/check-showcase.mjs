import { build } from "esbuild";
const src = `
import { emberdeepKeep } from "./src/showcase";
import { validate } from "./src/rules";
import { writeFileSync } from "node:fs";
for (const ring of [20, 16]) {
  const { adventure, world } = emberdeepKeep(ring);
  const lava = [];
  world.forEach((x, y, z, s) => { if (s === "minecraft:lava") for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]]) { const n = world.get(x+dx, y+dy, z+dz); if (n === "minecraft:air" || /torch|ladder|carpet|bars|vine|leaves|log|planks|fence|wool|hay|bookshelf|slab/.test(n)) lava.push([[x,y,z], n]); } });
  let leaves = 0; world.forEach((x, y, z, s) => { if (/leaves/.test(s) && !s.includes("persistent=true")) leaves++; });
  let plants = 0; world.forEach((x, y, z, s) => { if (/poppy|dandelion|grass\b|short_grass|fern|mushroom|flower|bluet|daisy|cornflower/.test(s)) plants++; });
  console.log(JSON.stringify({ ring, issues: validate(adventure, world), cells: adventure.blocks.cells.length, lava, leaves, plants, mobs: adventure.mobs.length }));
  writeFileSync("tools/samples/emberdeep-keep-" + ring + ".adventure.json", JSON.stringify(adventure));
}
`;
const out = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "node", format: "esm", loader: { ".json": "json" } });
await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

import { build } from "esbuild";
const src = `
import allowed from "./src/allowed.json";
import { World } from "./src/world";
import { buildMesh } from "./src/mesher";
const keys = new Set();
const atlas = { uv(name, face) { keys.add(name + "|" + face); return [0, 0, 1, 1]; } };
const extra = ["minecraft:redstone_lamp[lit=true]", "minecraft:redstone_wire[power=15]", ...allowed.filter((id) => id.endsWith("_door")).map((id) => id + "[half=upper]")];
for (const id of [...allowed, ...extra]) {
  const w = new World({ preset: "", ring: [12, 12], opening: [4, 4], depth: 4, height: 6, ground: "" });
  w.set(0, 2, 0, id);
  buildMesh(w, atlas, null);
}
console.log(JSON.stringify([...keys].sort()));
`;
const out = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "node", format: "esm", loader: { ".json": "json" } });
await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

import { build } from "esbuild";
const only = process.argv[2] ?? "";
const src = `
import { LEGENDARY } from "./src/legendary";
import { prove } from "./src/legendary/prove";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("tools/samples", { recursive: true });
let bad = 0;
for (const l of LEGENDARY) {
  if (${JSON.stringify(only)} && l.id !== ${JSON.stringify(only)}) continue;
  const level = l.make();
  const r = prove(level);
  console.log("== " + l.label + (r.ok ? " OK" : " FAILED"));
  for (const line of r.lines) console.log("  " + line);
  if (!r.ok) bad++;
  writeFileSync("tools/samples/" + l.id + ".adventure.json", JSON.stringify(level.adventure));
}
process.exitCode = bad ? 1 : 0;
`;
const out = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "node", format: "esm", loader: { ".json": "json" } });
await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

import { build } from "esbuild";
const out = await build({ stdin: { contents: 'import { leverCellar } from "./src/examples"; const e = leverCellar(); e.adventure.meta.license = "CC-BY-SA-4.0"; console.log(JSON.stringify(e.adventure));', resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, platform: "node", format: "esm", loader: { ".json": "json" } });
const code = out.outputFiles[0].text;
await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));

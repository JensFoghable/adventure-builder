import { createApp } from "./app.mjs";
import { runConverter } from "./convert.mjs";

const list = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined);
const env = process.env;
const adminToken = env.ADMIN_TOKEN || "";

const server = createApp({
  dataDir: env.DATA_DIR || "server/data",
  stagingDir: env.STAGING_DIR || undefined,
  adminToken,
  origins: list(env.ALLOWED_ORIGINS),
  trustProxy: !!env.TRUST_PROXY && env.TRUST_PROXY !== "0",
  maxSubmissions: env.MAX_SUBMISSIONS ? Number(env.MAX_SUBMISSIONS) : undefined,
  convert: env.CONVERTER_SCRIPT ? (args) => runConverter({ ...args, script: env.CONVERTER_SCRIPT, python: env.PYTHON || undefined }) : null,
});

const port = Number(env.SERVER_PORT || env.PORT || 8787);
const host = env.HOST || "127.0.0.1";
server.listen(port, host, () => {
  console.log(`Earthforge submissions on http://${host}:${port}`);
  console.log(adminToken ? "Admin API on" : "Admin API off (set ADMIN_TOKEN to turn it on)");
  console.log(env.CONVERTER_SCRIPT ? "Converter on" : "Converter off (approve only records the decision)");
});

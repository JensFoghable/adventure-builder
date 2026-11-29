import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const CONVERTER = path.resolve(here, "..", "tools", "adventure_to_world.py");

export function runConverter({ file, outDir, version, python = process.platform === "win32" ? "python" : "python3", script = CONVERTER, timeoutMs = 180000 }) {
  return new Promise((resolve) => {
    execFile(python, ["-I", script, file, "--version", String(version), "--out", outDir], { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error && typeof error.code !== "number") {
        resolve({ ok: false, code: null, stdout: String(stdout ?? ""), stderr: String(stderr || error.message) });
        return;
      }
      resolve({ ok: !error, code: error ? error.code : 0, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

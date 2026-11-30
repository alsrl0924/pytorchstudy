// Runs a Python script with the project's .venv interpreter (Windows or POSIX layout).
//   node scripts/run-venv.mjs scripts/verify-answers.py
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [path.join(root, ".venv", "Scripts", "python.exe"), path.join(root, ".venv", "bin", "python")];
const python = candidates.find((candidate) => existsSync(candidate));
if (!python) {
  console.error("No .venv found. Create it: python -m venv .venv, then install torch (CPU) and numpy.");
  process.exit(1);
}
const result = spawnSync(python, ["-I", ...process.argv.slice(2)], { cwd: root, stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
process.exit(result.status ?? 1);

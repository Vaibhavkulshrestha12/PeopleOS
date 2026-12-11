import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const windows = process.platform === "win32";
const venvPython = windows
  ? join(root, ".venv", "Scripts", "python.exe")
  : join(root, ".venv", "bin", "python");
const systemPython = process.env.PYTHON || (windows ? "python" : "python3");

function run(command, args, label) {
  console.log(`[setup:python] ${label}`);
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", env: process.env });
  if (result.error) {
    console.error(`[setup:python] ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status || 1);
}

if (!existsSync(venvPython)) {
  run(systemPython, ["-m", "venv", ".venv"], "Creating the project virtual environment.");
}

if (!existsSync(venvPython)) {
  console.error("[setup:python] Virtual environment was not created. Check that Python is installed and available on PATH.");
  process.exit(1);
}

run(venvPython, [
  "-m", "pip", "install", "--disable-pip-version-check",
  "--retries", "5", "--timeout", "30", "-r", "python/requirements.txt",
], "Installing FastAPI, Uvicorn, and OpenAI requirements.");

console.log("[setup:python] Python backend dependencies are ready.");

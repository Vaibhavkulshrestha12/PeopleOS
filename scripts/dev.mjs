import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const pythonPort = process.env.PEOPLEOS_AI_PORT || "8000";
const webPort = process.env.PORT || "3000";
const venvPython = process.platform === "win32"
  ? join(root, ".venv", "Scripts", "python.exe")
  : join(root, ".venv", "bin", "python");
const apiOnly = process.argv.includes("--api-only");
const webOnly = process.argv.includes("--web-only");
const env = {
  ...process.env,
  PYTHONUNBUFFERED: "1",
  PEOPLEOS_AI_PORT: pythonPort,
  PYTHON_SERVICE_URL: process.env.PYTHON_SERVICE_URL || `http://127.0.0.1:${pythonPort}/assistant`,
};

const children = [];
let stopping = false;

function stopAll(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill();
  }
  const forceExit = setTimeout(() => process.exit(exitCode), 5000);
  forceExit.unref();
}

function start(label, command, args) {
  const child = spawn(command, args, { cwd: root, env, stdio: "inherit", windowsHide: true });
  children.push(child);
  child.once("error", (error) => {
    console.error(`[${label}] could not start: ${error.message}`);
    stopAll(1);
  });
  child.once("exit", (code, signal) => {
    if (!stopping) {
      if (signal) console.error(`[${label}] stopped by ${signal}.`);
      else if (code !== 0) console.error(`[${label}] exited with code ${code}.`);
      stopAll(code || 0);
    }
  });
  return child;
}

if (!webOnly && !existsSync(venvPython)) {
  console.error("Python dependencies are not set up. Run `npm install` from the project root first.");
  process.exit(1);
}

const nextCli = join(root, "node_modules", "next", "dist", "bin", "next");
if (!apiOnly && !existsSync(nextCli)) {
  console.error("Next.js is not installed. Run `npm install` from the project root, then retry `npm run dev`.");
  process.exit(1);
}

if (!webOnly) start("FastAPI", venvPython, ["-m", "uvicorn", "python.service:app", "--host", "127.0.0.1", "--port", pythonPort, "--reload", "--reload-dir", join(root, "python")]);
if (!apiOnly) start("Next.js", process.execPath, [nextCli, "dev", "--hostname", "127.0.0.1", "--port", webPort]);
console.log(apiOnly ? `Starting FastAPI at http://127.0.0.1:${pythonPort}` : webOnly ? `Starting Next.js at http://localhost:${webPort}` : `Starting FastAPI at http://127.0.0.1:${pythonPort} and Next.js at http://localhost:${webPort}`);

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

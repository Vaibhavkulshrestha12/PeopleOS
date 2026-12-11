import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const directory = join(process.cwd(), "data");
const queues = new Map();
const onVercel = process.env.VERCEL === "1";

function upstashConfig() {
  if (!onVercel) return null;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Persistent storage is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or KV_REST_API_URL and KV_REST_API_TOKEN, for this Vercel environment.");
  return { url: url.replace(/\/+$/, ""), token };
}

async function redisCommand(config, command, args = []) {
  const response = await fetch(config.url, { method: "POST", headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" }, body: JSON.stringify([command.toUpperCase(), ...args]), cache: "no-store" });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error(`Persistent storage request failed (${response.status}).`);
  return data.result;
}

export async function readWorkspaceStore(file, initialValue) {
  const remote = upstashConfig();
  if (remote) {
    const encoded = await redisCommand(remote, "get", [`peopleos:${process.env.VERCEL_ENV || "production"}:${file}`]);
    return encoded ? JSON.parse(encoded) : structuredClone(initialValue);
  }
  await mkdir(directory, { recursive: true });
  const path = join(directory, file);
  try { return JSON.parse(await readFile(path, "utf8")); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeFile(path, JSON.stringify(initialValue, null, 2), "utf8");
    return structuredClone(initialValue);
  }
}

export async function updateWorkspaceStore(file, initialValue, update) {
  const previous = queues.get(file) || Promise.resolve();
  const operation = previous.then(async () => {
    const store = await readWorkspaceStore(file, initialValue);
    const result = await update(store);
    const remote = upstashConfig();
    if (remote) {
      await redisCommand(remote, "set", [`peopleos:${process.env.VERCEL_ENV || "production"}:${file}`, JSON.stringify(store)]);
      return result;
    }
    const path = join(directory, file);
    const temporary = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(store, null, 2), "utf8");
    await rename(temporary, path);
    return result;
  });
  queues.set(file, operation.catch(() => undefined));
  return operation;
}

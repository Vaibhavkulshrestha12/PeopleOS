import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const directory = join(process.cwd(), "data");
const queues = new Map();

export async function readWorkspaceStore(file, initialValue) {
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
    const path = join(directory, file);
    const temporary = `${path}.${crypto.randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(store, null, 2), "utf8");
    await rename(temporary, path);
    return result;
  });
  queues.set(file, operation.catch(() => undefined));
  return operation;
}

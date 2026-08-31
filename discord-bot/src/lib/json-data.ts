import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function dataFile(name: string) {
  return join(process.cwd(), "data", name);
}

export function readJsonFile<T>(name: string, fallback: T): T {
  try {
    const parsed = JSON.parse(readFileSync(dataFile(name), "utf8")) as T;
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonFile(name: string, data: unknown) {
  const file = dataFile(name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

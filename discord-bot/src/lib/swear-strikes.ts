import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

type StrikeRow = { n: number; at: number };
type FileShape = Record<string, StrikeRow>;

const DAY_MS = 24 * 60 * 60 * 1000;

export const SWEAR_LADDER = [
  { type: "warn" as const, seconds: 0, label: "ostrzeżenie 1/3" },
  { type: "timeout" as const, seconds: 5 * 60, label: "timeout 5 min" },
  { type: "timeout" as const, seconds: 15 * 60, label: "timeout 15 min" },
  { type: "timeout" as const, seconds: 60 * 60, label: "timeout 1 godz." }
];

function filePath() {
  return join(process.cwd(), "data", "swear-strikes.json");
}

function readAll(): FileShape {
  try {
    const parsed = JSON.parse(readFileSync(filePath(), "utf8")) as FileShape;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(data: FileShape) {
  const file = filePath();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data), "utf8");
}

function key(guildId: string, userId: string) {
  return `${guildId}:${userId}`;
}

export function addSwearStrike(guildId: string, userId: string) {
  const data = readAll();
  const id = key(guildId, userId);
  const prev = data[id];
  const fresh = !prev || Date.now() - prev.at > DAY_MS;
  const n = fresh ? 1 : prev.n + 1;
  data[id] = { n, at: Date.now() };
  writeAll(data);
  const step = SWEAR_LADDER[Math.min(n, SWEAR_LADDER.length) - 1]!;
  return { count: n, ...step };
}

export function swearNextHint(count: number) {
  if (count <= 1) return "Następny wulgaryzm = **timeout 5 minut**.";
  if (count === 2) return "Następny = **timeout 15 minut**.";
  if (count === 3) return "Następny = **timeout 1 godzina**.";
  return "Kolejne wulgaryzmy = znowu **timeout 1 godzina**.";
}

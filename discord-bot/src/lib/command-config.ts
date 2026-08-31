import { readJsonFile, writeJsonFile } from "./json-data.js";

export type CommandSetting = {
  enabled: boolean;
  cooldown: number;
  chance?: number;
  min?: number;
  max?: number;
};

type FileShape = { commands: Record<string, CommandSetting> };

const FILE = "command-settings.json";

export function getCommandSettings(): Record<string, CommandSetting> {
  return readJsonFile<FileShape>(FILE, { commands: {} }).commands || {};
}

export function getCommandSetting(name: string): CommandSetting {
  const row = getCommandSettings()[name];
  return {
    enabled: row?.enabled !== false,
    cooldown: Number(row?.cooldown) || 0,
    chance: row?.chance,
    min: row?.min,
    max: row?.max
  };
}

export function saveCommandSetting(name: string, patch: Partial<CommandSetting>) {
  const data = readJsonFile<FileShape>(FILE, { commands: {} });
  const prev = data.commands[name] || { enabled: true, cooldown: 0 };
  data.commands[name] = {
    enabled: typeof patch.enabled === "boolean" ? patch.enabled : prev.enabled,
    cooldown: Number.isFinite(Number(patch.cooldown)) ? Math.max(0, Number(patch.cooldown)) : prev.cooldown,
    chance: patch.chance != null ? Number(patch.chance) : prev.chance,
    min: patch.min != null ? Number(patch.min) : prev.min,
    max: patch.max != null ? Number(patch.max) : prev.max
  };
  writeJsonFile(FILE, data);
  return data.commands[name];
}

const lastUse = new Map<string, number>();

export function assertCommandAllowed(name: string, userId: string) {
  const row = getCommandSetting(name);
  if (!row.enabled) throw new Error("Ta komenda jest wyłączona w panelu.");
  if (row.cooldown > 0) {
    const key = `${name}:${userId}`;
    const prev = lastUse.get(key) || 0;
    const wait = row.cooldown * 1000 - (Date.now() - prev);
    if (wait > 0) throw new Error(`Poczekaj jeszcze ${Math.ceil(wait / 1000)} s (cooldown).`);
    lastUse.set(key, Date.now());
  }
}

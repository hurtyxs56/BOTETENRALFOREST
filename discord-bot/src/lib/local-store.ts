import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { config } from "../config.js";
import type { AutomodSettings, DiscordSettings } from "./settings.js";

export type GuildStore = {
  discord: DiscordSettings;
  automod: Partial<AutomodSettings>;
};

type FileShape = {
  guilds: Record<string, GuildStore>;
};

function storePath() {
  return join(process.cwd(), "data", "guild-settings.json");
}

function empty(): FileShape {
  return { guilds: {} };
}

function readFile(): FileShape {
  try {
    const raw = readFileSync(storePath(), "utf8");
    const parsed = JSON.parse(raw) as FileShape;
    if (!parsed || typeof parsed !== "object" || !parsed.guilds) return empty();
    return parsed;
  } catch {
    return empty();
  }
}

function writeFile(data: FileShape) {
  const file = storePath();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

export function readGuildStore(guildId?: string): GuildStore {
  const data = readFile();
  const id = guildId || config.guildId;
  if (id && data.guilds[id]) return data.guilds[id];
  const first = Object.values(data.guilds)[0];
  return first || { discord: {}, automod: {} };
}

export function writeGuildStore(guildId: string, patch: Partial<GuildStore>) {
  const data = readFile();
  const prev = data.guilds[guildId] || { discord: {}, automod: {} };
  data.guilds[guildId] = {
    discord: { ...prev.discord, ...patch.discord },
    automod: { ...prev.automod, ...patch.automod }
  };
  writeFile(data);
  return data.guilds[guildId];
}

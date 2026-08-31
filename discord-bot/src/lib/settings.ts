import { api, apiSafe } from "./api.js";
import { readGuildStore, writeGuildStore } from "./local-store.js";
import { config } from "../config.js";

export type RoleCatalogEntry = { id: string; name: string; key: string };

export type DiscordSettings = {
  ticketsCategoryId?: string;
  ticketPanelChannelId?: string;
  logsChannelId?: string;
  giveawaysChannelId?: string;
  eventsChannelId?: string;
  statusChannelId?: string;
  chatMcChannelId?: string;
  welcomeChannelId?: string;
  goodbyeChannelId?: string;
  memberCountChannelId?: string;
  onlineCountChannelId?: string;
  verificationChannelId?: string;
  regulaminChannelId?: string;
  linkChannelId?: string;
  recruitmentCategoryId?: string;
  recruitmentPanelChannelId?: string;
  recruitmentStaffChannelId?: string;
  musicVoiceChannelId?: string;
  helpWaitingChannelId?: string;
  verifiedRoleId?: string;
  playerRoleId?: string;
  botRoleId?: string;
  welcomeMessage?: string;
  welcomeEnabled?: boolean;
  goodbyeMessage?: string;
  goodbyeEnabled?: boolean;
  staffRoleIds?: string[];
  roleCatalog?: RoleCatalogEntry[];
  ticketsEnabled?: boolean;
  ticketStaffRoleId?: string;
  ticketPanelTitle?: string;
  ticketButtonText?: string;
  ticketButtonColor?: "success" | "primary" | "secondary" | "danger";
  ticketPanelDescription?: string;
  autoroleEnabled?: boolean;
  autoroleRoleId?: string;
};

export type AutomodSettings = {
  spam: boolean;
  flood: boolean;
  ads: boolean;
  discordInvites: boolean;
  links: boolean;
  caps: boolean;
  badWords: boolean;
  mentionSpam: boolean;
  badWordsList: string[];
  maxMentions: number;
  floodMax: number;
  floodWindowMs: number;
  capsRatio: number;
  timeoutSeconds: number;
  exemptRoleIds: string[];
  roleCatalog?: RoleCatalogEntry[];
};

export const AUTOMOD_DEFAULTS: AutomodSettings = {
  spam: true,
  flood: true,
  ads: true,
  discordInvites: true,
  links: true,
  caps: true,
  badWords: true,
  mentionSpam: true,
  badWordsList: [
    "kurwa",
    "kurwy",
    "kurew",
    "kurewski",
    "skurwysyn",
    "chuj",
    "chuja",
    "huj",
    "kutas",
    "pizda",
    "cipa",
    "jebac",
    "jebany",
    "jebana",
    "pierdol",
    "spierdalaj",
    "wypierdalaj",
    "pojeb",
    "zjeb",
    "cwel",
    "ciota",
    "dupa"
  ],
  maxMentions: 5,
  floodMax: 5,
  floodWindowMs: 5000,
  capsRatio: 0.75,
  timeoutSeconds: 0,
  exemptRoleIds: []
};

export type AppSettings = {
  discord: DiscordSettings;
  automod: AutomodSettings;
};

const CACHE_MS = 8_000;
let settingsCache: { at: number; data: AppSettings } | null = null;
let automodCache: { at: number; data: AutomodSettings } | null = null;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function pickDiscord(raw: unknown): DiscordSettings {
  const root = asRecord(raw);
  const nested = asRecord(root.discord || root.settings || root.value || raw);
  const src = (nested.discord ? asRecord(nested.discord) : nested) as DiscordSettings;
  return src;
}

function pickAutomod(raw: unknown): AutomodSettings {
  const root = asRecord(raw);
  const nestedRaw = root.automod ?? root.value ?? root.settings ?? raw;
  const nested = asRecord(nestedRaw) as Partial<AutomodSettings>;
  const list = Array.isArray(nested.badWordsList) ? nested.badWordsList : AUTOMOD_DEFAULTS.badWordsList;
  const exempt = Array.isArray(nested.exemptRoleIds) ? nested.exemptRoleIds.filter(Boolean) : AUTOMOD_DEFAULTS.exemptRoleIds;
  const catalog = Array.isArray(nested.roleCatalog) ? nested.roleCatalog : undefined;
  return { ...AUTOMOD_DEFAULTS, ...nested, badWordsList: list, exemptRoleIds: exempt, roleCatalog: catalog };
}

function mergeDiscord(remote: DiscordSettings, local: DiscordSettings): DiscordSettings {
  return { ...remote, ...local };
}

function mergeAutomod(remote: AutomodSettings, local: Partial<AutomodSettings>): AutomodSettings {
  const list = Array.isArray(local.badWordsList) ? local.badWordsList : remote.badWordsList;
  const exempt = Array.isArray(local.exemptRoleIds) ? local.exemptRoleIds : remote.exemptRoleIds;
  return {
    ...remote,
    ...local,
    badWordsList: list,
    exemptRoleIds: exempt,
    roleCatalog: local.roleCatalog || remote.roleCatalog
  };
}

export async function getSettings(force = false, guildId?: string): Promise<AppSettings> {
  if (!force && settingsCache && Date.now() - settingsCache.at < CACHE_MS) return settingsCache.data;
  const local = readGuildStore(guildId || config.guildId);
  const raw = await apiSafe<unknown>("/settings");
  const data: AppSettings = {
    discord: mergeDiscord(pickDiscord(raw), local.discord),
    automod: mergeAutomod(pickAutomod(raw), local.automod)
  };
  settingsCache = { at: Date.now(), data };
  return data;
}

export async function getDiscordSettings(guildId?: string): Promise<DiscordSettings> {
  return (await getSettings(false, guildId)).discord;
}

export async function getAutomodSettings(guildId?: string): Promise<AutomodSettings> {
  if (automodCache && Date.now() - automodCache.at < CACHE_MS) return automodCache.data;
  const local = readGuildStore(guildId || config.guildId);
  const raw = await apiSafe<unknown>("/settings/automod");
  const data = mergeAutomod(raw ? pickAutomod(raw) : (await getSettings(true, guildId)).automod, local.automod);
  automodCache = { at: Date.now(), data };
  return data;
}

export async function saveDiscordSettings(discord: DiscordSettings, guildId?: string, discordId?: string) {
  const id = guildId || config.guildId;
  if (id) writeGuildStore(id, { discord });
  settingsCache = null;
  try {
    return await api<unknown>("/settings/discord", { method: "PUT", body: discord, discordId });
  } catch {
    return discord;
  }
}

export async function saveAutomodSettings(automod: Partial<AutomodSettings>, guildId?: string) {
  const id = guildId || config.guildId;
  if (id) writeGuildStore(id, { automod });
  automodCache = null;
  settingsCache = null;
  await apiSafe("/settings/automod", { method: "PUT", body: automod });
}

export function invalidateSettingsCache() {
  settingsCache = null;
  automodCache = null;
}

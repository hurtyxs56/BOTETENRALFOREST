import { readJsonFile, writeJsonFile } from "./json-data.js";

export type EconomySettings = {
  symbol: string;
  symbolPosition: "before" | "after";
  startWallet: number;
  startBank: number;
  tax: number;
};

export type EconomyPlayer = {
  discordId: string;
  discordTag: string;
  nick: string;
  avatar: string;
  wallet: number;
  bank: number;
};

type FileShape = {
  settings: EconomySettings;
  players: Record<string, EconomyPlayer>;
};

const FILE = "economy.json";

export const DEFAULT_ECONOMY: EconomySettings = {
  symbol: "$",
  symbolPosition: "before",
  startWallet: 0,
  startBank: 0,
  tax: 0
};

function empty(): FileShape {
  return { settings: { ...DEFAULT_ECONOMY }, players: {} };
}

export function readEconomy(): FileShape {
  const data = readJsonFile<FileShape>(FILE, empty());
  return {
    settings: { ...DEFAULT_ECONOMY, ...(data.settings || {}) },
    players: data.players && typeof data.players === "object" ? data.players : {}
  };
}

export function saveEconomySettings(patch: Partial<EconomySettings>) {
  const data = readEconomy();
  if (typeof patch.symbol === "string" && patch.symbol.trim()) data.settings.symbol = patch.symbol.trim().slice(0, 8);
  if (patch.symbolPosition === "before" || patch.symbolPosition === "after") data.settings.symbolPosition = patch.symbolPosition;
  if (Number.isFinite(Number(patch.startWallet))) data.settings.startWallet = Math.max(0, Number(patch.startWallet));
  if (Number.isFinite(Number(patch.startBank))) data.settings.startBank = Math.max(0, Number(patch.startBank));
  if (Number.isFinite(Number(patch.tax))) data.settings.tax = Math.min(100, Math.max(0, Number(patch.tax)));
  writeJsonFile(FILE, data);
  return data.settings;
}

export function upsertEconomyPlayer(row: Partial<EconomyPlayer> & { discordId: string }) {
  const data = readEconomy();
  const prev = data.players[row.discordId];
  const next: EconomyPlayer = {
    discordId: row.discordId,
    discordTag: String(row.discordTag || prev?.discordTag || ""),
    nick: String(row.nick || prev?.nick || ""),
    avatar: String(row.avatar || prev?.avatar || ""),
    wallet: row.wallet != null ? Math.max(0, Number(row.wallet)) : prev?.wallet ?? data.settings.startWallet,
    bank: row.bank != null ? Math.max(0, Number(row.bank)) : prev?.bank ?? data.settings.startBank
  };
  data.players[row.discordId] = next;
  writeJsonFile(FILE, data);
  return next;
}

export function resetEconomy() {
  const data = readEconomy();
  data.players = {};
  writeJsonFile(FILE, data);
}

import { readJsonFile, writeJsonFile } from "./json-data.js";

export type VoiceRewards = { 1: string; 2: string; 3: string };

export type VoiceSettings = {
  enabled: boolean;
  reportChannelId: string;
  notifyJoinLeave: boolean;
  notifyServer: boolean;
  weeklyRanking: boolean;
  monthlyRanking: boolean;
  rewards: VoiceRewards;
};

export type VoiceUser = {
  all: number;
  week: number;
  month: number;
  weekStart: string;
  monthStart: string;
  displayName: string;
  username: string;
  avatar: string;
};

type FileShape = {
  settings: VoiceSettings;
  sessions: Record<string, number>;
  users: Record<string, VoiceUser>;
};

const FILE = "voice-time.json";

export const DEFAULT_VOICE: VoiceSettings = {
  enabled: true,
  reportChannelId: "",
  notifyJoinLeave: false,
  notifyServer: false,
  weeklyRanking: true,
  monthlyRanking: true,
  rewards: { 1: "", 2: "", 3: "" }
};

function mondayIso(d = new Date()) {
  const day = d.getDay() || 7;
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - day + 1);
  return copy.toISOString().slice(0, 10);
}

function monthIso(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function empty(): FileShape {
  return { settings: { ...DEFAULT_VOICE, rewards: { 1: "", 2: "", 3: "" } }, sessions: {}, users: {} };
}

export function readVoiceTime(): FileShape {
  const data = readJsonFile<FileShape>(FILE, empty());
  return {
    settings: { ...DEFAULT_VOICE, ...(data.settings || {}), rewards: { ...DEFAULT_VOICE.rewards, ...(data.settings?.rewards || {}) } },
    sessions: data.sessions || {},
    users: data.users || {}
  };
}

export function saveVoiceSettings(patch: Partial<VoiceSettings>) {
  const data = readVoiceTime();
  if (typeof patch.enabled === "boolean") data.settings.enabled = patch.enabled;
  if (typeof patch.reportChannelId === "string") data.settings.reportChannelId = patch.reportChannelId.trim();
  if (typeof patch.notifyJoinLeave === "boolean") data.settings.notifyJoinLeave = patch.notifyJoinLeave;
  if (typeof patch.notifyServer === "boolean") data.settings.notifyServer = patch.notifyServer;
  if (typeof patch.weeklyRanking === "boolean") data.settings.weeklyRanking = patch.weeklyRanking;
  if (typeof patch.monthlyRanking === "boolean") data.settings.monthlyRanking = patch.monthlyRanking;
  if (patch.rewards) data.settings.rewards = { ...data.settings.rewards, ...patch.rewards };
  writeJsonFile(FILE, data);
  return data.settings;
}

function touchUser(data: FileShape, userId: string, meta?: { displayName?: string; username?: string; avatar?: string }) {
  const weekStart = mondayIso();
  const monthStart = monthIso();
  let row = data.users[userId];
  if (!row) {
    row = { all: 0, week: 0, month: 0, weekStart, monthStart, displayName: "", username: "", avatar: "" };
  }
  if (row.weekStart !== weekStart) {
    row.week = 0;
    row.weekStart = weekStart;
  }
  if (row.monthStart !== monthStart) {
    row.month = 0;
    row.monthStart = monthStart;
  }
  if (meta?.displayName) row.displayName = meta.displayName;
  if (meta?.username) row.username = meta.username;
  if (meta?.avatar) row.avatar = meta.avatar;
  data.users[userId] = row;
  return row;
}

export function voiceJoin(userId: string, meta: { displayName?: string; username?: string; avatar?: string }) {
  const data = readVoiceTime();
  if (!data.settings.enabled) return;
  touchUser(data, userId, meta);
  data.sessions[userId] = Date.now();
  writeJsonFile(FILE, data);
}

export function voiceLeave(userId: string, meta: { displayName?: string; username?: string; avatar?: string }) {
  const data = readVoiceTime();
  const started = data.sessions[userId];
  delete data.sessions[userId];
  if (!started) {
    writeJsonFile(FILE, data);
    return 0;
  }
  const delta = Math.max(0, Date.now() - started);
  const row = touchUser(data, userId, meta);
  row.all += delta;
  row.week += delta;
  row.month += delta;
  writeJsonFile(FILE, data);
  return delta;
}

export function voiceRanking(period: "week" | "month" | "all") {
  const data = readVoiceTime();
  const key = period === "week" ? "week" : period === "month" ? "month" : "all";
  return Object.entries(data.users)
    .map(([id, row]) => ({
      id,
      displayName: row.displayName || "Gracz",
      username: row.username || "",
      avatar: row.avatar || "",
      time: row[key] || 0
    }))
    .filter((row) => row.time > 0)
    .sort((a, b) => b.time - a.time)
    .slice(0, 50);
}

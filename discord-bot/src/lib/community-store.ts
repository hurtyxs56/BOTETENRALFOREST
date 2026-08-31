import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomInt } from "node:crypto";

export type VerifyKey = {
  code: string;
  discordId: string;
  discordTag: string;
  guildId: string;
  createdAt: string;
  expiresAt: string;
  used: boolean;
  granted?: boolean;
  uuid?: string;
  nick?: string;
};

export type McIssuedCode = {
  code: string;
  uuid: string;
  nick: string;
  createdAt: string;
  expiresAt: string;
  used: boolean;
  discordId?: string;
};

export type RecruitmentApplication = {
  id: string;
  guildId: string;
  userId: string;
  userTag: string;
  createdAt: string;
  status: "pending" | "accepted" | "rejected";
  answers: {
    nick: string;
    age: string;
    rank: string;
    experience: string;
    why: string;
  };
  channelId?: string;
  staffMessageId?: string;
  decidedBy?: string;
  decidedByName?: string;
  decidedAt?: string;
  discordSynced: boolean;
};

type VerifyFile = { keys: VerifyKey[] };
type RecruitFile = { applications: RecruitmentApplication[] };

function dataDir() {
  return join(process.cwd(), "data");
}

function verifyPath() {
  return join(dataDir(), "verify-keys.json");
}

function recruitPath() {
  return join(dataDir(), "recruitment.json");
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

export function normalizeKey(raw: string) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/^EF-/, "EF-");
}

export function createVerifyCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let body = "";
  for (let i = 0; i < 6; i += 1) body += alphabet[randomInt(alphabet.length)];
  return `EF-${body}`;
}

export function listVerifyKeys(): VerifyKey[] {
  return readJson<VerifyFile>(verifyPath(), { keys: [] }).keys || [];
}

export function saveVerifyKeys(keys: VerifyKey[]) {
  writeJson(verifyPath(), { keys });
}

export function issueVerifyKey(input: { discordId: string; discordTag: string; guildId: string }): VerifyKey {
  const keys = listVerifyKeys().filter((row) => Date.parse(row.expiresAt) > Date.now() || !row.used);
  const existing = keys.find((row) => row.discordId === input.discordId && !row.used && Date.parse(row.expiresAt) > Date.now());
  if (existing) return existing;
  const next: VerifyKey = {
    code: createVerifyCode(),
    discordId: input.discordId,
    discordTag: input.discordTag,
    guildId: input.guildId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    used: false
  };
  keys.push(next);
  saveVerifyKeys(keys.slice(-400));
  return next;
}

export function findVerifyKey(code: string) {
  const normalized = normalizeKey(code);
  return listVerifyKeys().find((row) => normalizeKey(row.code) === normalized) || null;
}

export function redeemVerifyKey(code: string, uuid: string, nick: string) {
  const normalized = normalizeKey(code);
  const keys = listVerifyKeys();
  const row = keys.find((item) => normalizeKey(item.code) === normalized);
  if (!row) return { ok: false as const, reason: "Kod jest nieprawidłowy" };
  if (row.used) return { ok: false as const, reason: "Ten kod został już użyty" };
  if (Date.parse(row.expiresAt) <= Date.now()) return { ok: false as const, reason: "Kod wygasł — wygeneruj nowy na Discordzie" };
  row.used = true;
  row.uuid = uuid;
  row.nick = nick;
  saveVerifyKeys(keys);
  return { ok: true as const, key: row };
}

export function pendingPluginVerifies(): VerifyKey[] {
  return listVerifyKeys().filter((row) => row.used && !row.granted && Boolean(row.discordId) && Boolean(row.guildId));
}

export function markVerifyGranted(code: string) {
  const keys = listVerifyKeys();
  const row = keys.find((item) => normalizeKey(item.code) === normalizeKey(code));
  if (!row) return;
  row.granted = true;
  saveVerifyKeys(keys);
}

export function verifyKeysPath() {
  return verifyPath();
}

export function ensureDataFiles() {
  writeJson(verifyPath(), readJson<VerifyFile>(verifyPath(), { keys: [] }));
  writeJson(recruitPath(), readJson<RecruitFile>(recruitPath(), { applications: [] }));
  writeJson(mcCodesPath(), readJson<{ codes: McIssuedCode[] }>(mcCodesPath(), { codes: [] }));
}

function mcCodesPath() {
  return join(dataDir(), "mc-codes.json");
}

export function mcCodesFilePath() {
  return mcCodesPath();
}

function listMcCodes(): McIssuedCode[] {
  return readJson<{ codes?: McIssuedCode[] }>(mcCodesPath(), { codes: [] }).codes || [];
}

function saveMcCodes(codes: McIssuedCode[]) {
  writeJson(mcCodesPath(), { codes: codes.slice(-400) });
}

export function createMcCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let body = "";
  for (let i = 0; i < 6; i += 1) body += alphabet[randomInt(alphabet.length)];
  return `MC-${body}`;
}

export function issueMcCode(uuid: string, nick: string): McIssuedCode {
  const codes = listMcCodes().filter((row) => Date.parse(row.expiresAt) > Date.now() || !row.used);
  const existing = codes.find((row) => row.uuid === uuid && !row.used && Date.parse(row.expiresAt) > Date.now());
  if (existing) return existing;
  const next: McIssuedCode = {
    code: createMcCode(),
    uuid,
    nick,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    used: false
  };
  codes.push(next);
  saveMcCodes(codes);
  return next;
}

export function redeemMcCode(code: string, discordId: string) {
  const normalized = normalizeKey(code).replace(/^EF-/, "MC-");
  const variants = [
    normalized,
    normalized.replace(/^MC-/, ""),
    normalized.startsWith("MC-") ? normalized : `MC-${normalized.replace(/^EF-/, "")}`
  ].map((value) => value.toUpperCase());
  const codes = listMcCodes();
  const row = codes.find((item) => variants.includes(normalizeKey(item.code)));
  if (!row) return { ok: false as const, reason: "Nie ma takiego kodu z Minecraft. Na serwerze wpisz `/klucz` bez argumentów." };
  if (row.used) return { ok: false as const, reason: "Ten kod został już użyty." };
  if (Date.parse(row.expiresAt) <= Date.now()) return { ok: false as const, reason: "Kod wygasł. Wpisz `/klucz` jeszcze raz w grze." };
  row.used = true;
  row.discordId = discordId;
  saveMcCodes(codes);
  return { ok: true as const, code: row };
}

export function listApplications(): RecruitmentApplication[] {
  return readJson<RecruitFile>(recruitPath(), { applications: [] }).applications || [];
}

export function saveApplications(applications: RecruitmentApplication[]) {
  writeJson(recruitPath(), { applications });
}

export function upsertApplication(app: RecruitmentApplication) {
  const all = listApplications();
  const index = all.findIndex((row) => row.id === app.id);
  if (index >= 0) all[index] = app;
  else all.push(app);
  saveApplications(all.slice(-200));
  return app;
}

export function findApplication(id: string) {
  return listApplications().find((row) => row.id === id) || null;
}

export function pendingApplication(userId: string, guildId: string) {
  return (
    listApplications().find(
      (row) => row.userId === userId && row.guildId === guildId && row.status === "pending"
    ) || null
  );
}

export function decideApplication(
  id: string,
  status: "accepted" | "rejected",
  actor: { id: string; name: string },
  syncNow = false
) {
  const app = findApplication(id);
  if (!app) return null;
  app.status = status;
  app.decidedBy = actor.id;
  app.decidedByName = actor.name;
  app.decidedAt = new Date().toISOString();
  app.discordSynced = syncNow;
  upsertApplication(app);
  return app;
}

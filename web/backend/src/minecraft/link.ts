import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { bridge } from "./bridge.js";

function normalizeCode(raw: string) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function codeVariants(code: string) {
  const normalized = normalizeCode(code);
  const stripped = normalized.replace(/^EF-/, "");
  return [...new Set([normalized, stripped, normalized.startsWith("EF-") ? normalized : `EF-${stripped}`])];
}

type FileKey = {
  code: string;
  discordId: string;
  discordTag?: string;
  used?: boolean;
  expiresAt?: string;
  uuid?: string;
  nick?: string;
};

function verifyKeyFiles() {
  return [
    process.env.VERIFY_KEYS_PATH,
    join(process.cwd(), "discord-bot/data/verify-keys.json"),
    join(process.cwd(), "../discord-bot/data/verify-keys.json"),
    join(process.cwd(), "../../discord-bot/data/verify-keys.json"),
    "/home/container/discord-bot/data/verify-keys.json"
  ].filter((value): value is string => Boolean(value));
}

function redeemFromFile(code: string, uuid: string, nick: string) {
  const variants = codeVariants(code);
  for (const file of verifyKeyFiles()) {
    if (!existsSync(file)) continue;
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8")) as { keys?: FileKey[] };
      const keys = parsed.keys || [];
      const row = keys.find((item) => variants.includes(normalizeCode(item.code)));
      if (!row) continue;
      if (row.used) return { ok: false as const, reason: "Ten kod został już użyty" };
      if (row.expiresAt && Date.parse(row.expiresAt) <= Date.now()) {
        return { ok: false as const, reason: "Kod wygasł — wygeneruj nowy na Discordzie" };
      }
      row.used = true;
      row.uuid = uuid;
      row.nick = nick;
      writeFileSync(file, JSON.stringify({ keys }, null, 2), "utf8");
      return { ok: true as const, discordId: row.discordId, discordName: row.discordTag || "Discord" };
    } catch {
      continue;
    }
  }
  return null;
}

export async function confirmMinecraftLink(payload: Record<string, unknown>) {
  const code = normalizeCode(String(payload.code || ""));
  const uuid = String(payload.uuid || "").trim();
  const nick = String(payload.nick || "").trim();

  const fail = (reason: string) => {
    try {
      bridge.send("linkResult", { ok: false, uuid, nick, reason });
    } catch {
      /* most może być już rozłączony */
    }
  };

  if (!code || !uuid || !nick) {
    fail("Brak kodu, UUID lub nicku");
    return;
  }

  let discordId = "";
  let discordName = "";

  const row = await prisma.linkCode.findFirst({
    where: { code: { in: codeVariants(code) }, used: false, expiresAt: { gt: new Date() } }
  });
  if (row) {
    const wildcard = row.nick === "*" || row.nick === "" || row.nick.toUpperCase() === "ANY";
    if (!wildcard && row.nick.toLowerCase() !== nick.toLowerCase()) {
      fail("Nick nie zgadza się z kodem z panelu / Discorda");
      return;
    }
    discordId = row.discordId;
    await prisma.linkCode.update({ where: { id: row.id }, data: { used: true } });
  } else {
    const file = redeemFromFile(code, uuid, nick);
    if (!file) {
      fail("Kod jest nieprawidłowy lub wygasł");
      return;
    }
    if (!file.ok) {
      fail(file.reason);
      return;
    }
    discordId = file.discordId;
    discordName = file.discordName;
  }

  const user = await prisma.user.upsert({
    where: { discordId },
    update: discordName ? { discordName } : {},
    create: { discordId, discordName: discordName || discordId }
  });

  const existingUuid = await prisma.accountLink.findFirst({ where: { minecraftUuid: uuid } });
  if (existingUuid && existingUuid.userId !== user.id) {
    fail("To konto Minecraft jest już połączone z innym Discordem");
    return;
  }

  const player = await prisma.minecraftPlayer.upsert({
    where: { uuid },
    update: { nick },
    create: { uuid, nick, firstJoin: new Date(), lastJoin: new Date() }
  });

  await prisma.accountLink.upsert({
    where: { userId: user.id },
    update: {
      playerId: player.id,
      discordId: user.discordId,
      minecraftUuid: uuid,
      minecraftNick: nick
    },
    create: {
      userId: user.id,
      playerId: player.id,
      discordId: user.discordId,
      minecraftUuid: uuid,
      minecraftNick: nick
    }
  });

  await audit({
    actorId: user.id,
    actorName: user.discordName,
    action: "ACCOUNT_LINK",
    target: nick,
    source: "MINECRAFT",
    metadata: { uuid, code }
  });

  try {
    bridge.send("linkResult", { ok: true, uuid, nick, discordName: user.discordName });
  } catch {
    /* ignore */
  }
}

function mcCodeFiles() {
  return [
    join(process.cwd(), "discord-bot/data/mc-codes.json"),
    join(process.cwd(), "../discord-bot/data/mc-codes.json"),
    join(process.cwd(), "../../discord-bot/data/mc-codes.json"),
    "/home/container/discord-bot/data/mc-codes.json"
  ];
}

export function issueMinecraftCode(payload: Record<string, unknown>) {
  const uuid = String(payload.uuid || "").trim();
  const nick = String(payload.nick || "").trim();
  const fail = (reason: string) => {
    try {
      bridge.send("mcCode", { ok: false, uuid, nick, reason });
    } catch {
      /* ignore */
    }
  };
  if (!uuid || !nick) {
    fail("Brak UUID lub nicku");
    return;
  }
  const file = mcCodeFiles()[0];
  mkdirSync(dirname(file), { recursive: true });
  type Row = { code: string; uuid: string; nick: string; createdAt: string; expiresAt: string; used: boolean };
  let codes: Row[] = [];
  if (existsSync(file)) {
    try {
      codes = (JSON.parse(readFileSync(file, "utf8")) as { codes?: Row[] }).codes || [];
    } catch {
      codes = [];
    }
  }
  const fresh = codes.filter((row) => Date.parse(row.expiresAt) > Date.now() || !row.used);
  const existing = fresh.find((row) => row.uuid === uuid && !row.used && Date.parse(row.expiresAt) > Date.now());
  if (existing) {
    try {
      bridge.send("mcCode", { ok: true, uuid, nick, code: existing.code });
    } catch {
      /* ignore */
    }
    return;
  }
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let body = "";
  for (let i = 0; i < 6; i += 1) body += alphabet[Math.floor(Math.random() * alphabet.length)];
  const row: Row = {
    code: `MC-${body}`,
    uuid,
    nick,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    used: false
  };
  fresh.push(row);
  writeFileSync(file, JSON.stringify({ codes: fresh.slice(-400) }, null, 2), "utf8");
  try {
    bridge.send("mcCode", { ok: true, uuid, nick, code: row.code });
  } catch {
    /* ignore */
  }
}

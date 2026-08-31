"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const crypto = require("node:crypto");

const DATA_DIR = path.join(__dirname, "discord-bot", "data");
const REQUIREMENTS = [
  "Masz 15+ lat.",
  "Mikrofon, spokojny głos, nie wrzeszczysz na VC.",
  "Znasz regulamin Easy HC (jedno życie, bez cheatów).",
  "Jesteś aktywny kilka razy w tygodniu.",
  "Brak banów i poważnych kar z ostatnich 30 dni.",
  "Konto Minecraft powiązane kluczem (/klucz).",
  "Kultura. Zero ego „bo ja admin”.",
  "Startujesz od Helpera — Moderator to kolejny krok."
];

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function verifyFile() {
  return path.join(DATA_DIR, "verify-keys.json");
}

function recruitFile() {
  return path.join(DATA_DIR, "recruitment.json");
}

function statusFile() {
  return path.join(DATA_DIR, "panel-status.json");
}

function regulaminFile() {
  return path.join(DATA_DIR, "regulamin.json");
}

function regulaminBundled() {
  return path.join(__dirname, "discord-bot", "src", "lib", "regulamin-sections.json");
}

function readRegulaminDoc() {
  const custom = readJson(regulaminFile(), null);
  if (custom && Array.isArray(custom.sections) && custom.sections.length) return custom;
  return readJson(regulaminBundled(), { sections: [] });
}

function guildSettingsFile() {
  return path.join(DATA_DIR, "guild-settings.json");
}

function mcCodesFile() {
  return path.join(DATA_DIR, "mc-codes.json");
}

function readGuildSettings() {
  return readJson(guildSettingsFile(), { guilds: {} });
}

function writeGuildSettings(data) {
  writeJson(guildSettingsFile(), data);
}

function firstGuildStore() {
  const data = readGuildSettings();
  const ids = Object.keys(data.guilds || {});
  const status = readJson(statusFile(), {});
  const prefer = status.guilds && status.guilds[0] && status.guilds[0].id;
  const id = (prefer && data.guilds[prefer] ? prefer : ids[0]) || prefer || "";
  const store = (id && data.guilds[id]) || { discord: {}, automod: {} };
  return { id, store, data };
}

const AUTOMOD_KEYS = [
  ["spam", "Spam"],
  ["flood", "Flood"],
  ["ads", "Reklamy"],
  ["discordInvites", "Zaproszenia Discord"],
  ["links", "Linki"],
  ["caps", "CAPS"],
  ["badWords", "Wulgaryzmy"],
  ["mentionSpam", "Mention spam"]
];

function json(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Niepoprawny JSON"));
      }
    });
    req.on("error", reject);
  });
}

function normalizeCode(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function staffAllowlist() {
  return String(process.env.STAFF_DISCORD_IDS || process.env.DISCORD_OWNER_ID || "")
    .split(/[,\s]+/)
    .filter(Boolean);
}

function isStaff(req) {
  const cookies = parseCookies(req.headers.cookie);
  const id = cookies.ef_id;
  if (!id) return false;
  if (staffAllowlist().includes(id)) return true;
  const status = readJson(statusFile(), {});
  const ids = Array.isArray(status.staffUserIds) ? status.staffUserIds : [];
  return ids.includes(id);
}

function identity(req) {
  const cookies = parseCookies(req.headers.cookie);
  return { id: cookies.ef_id || "", name: cookies.ef_name || "", avatar: cookies.ef_avatar || "" };
}

function isApiKey(req) {
  const expected = String(process.env.API_KEY || "").trim();
  if (!expected) return false;
  const header = req.headers["x-api-key"];
  const fromHeader = Array.isArray(header) ? header[0] : header || "";
  const auth = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return fromHeader === expected || auth === expected;
}

const DEFAULT_BRIDGE_SECRET = "ef_bridge_7fK9mQ2xV8rN4pL6zT1wY5aC3dE9uH0s";
const pluginClients = new Set();

function bridgeSecret() {
  return String(process.env.BRIDGE_SECRET || DEFAULT_BRIDGE_SECRET).trim();
}

function sendToPlugin(type, payload) {
  let sent = 0;
  for (const socket of pluginClients) {
    if (socket.readyState === 1) {
      sendWs(socket, type, payload);
      sent += 1;
    }
  }
  return sent;
}

function redeemVerifyKey(code, uuid, nick) {
  const normalized = normalizeCode(code);
  const variants = [normalized, normalized.replace(/^EF-/, ""), normalized.startsWith("EF-") ? normalized : `EF-${normalized}`];
  const parsed = readJson(verifyFile(), { keys: [] });
  const keys = parsed.keys || [];
  const row = keys.find((item) => variants.includes(normalizeCode(item.code)));
  if (!row) return { ok: false, reason: "Kod jest nieprawidłowy" };
  if (row.used) return { ok: false, reason: "Ten kod został już użyty" };
  if (row.expiresAt && Date.parse(row.expiresAt) <= Date.now()) {
    return { ok: false, reason: "Kod wygasł — wygeneruj nowy na Discordzie" };
  }
  row.used = true;
  row.uuid = uuid;
  row.nick = nick;
  writeJson(verifyFile(), { keys });
  return { ok: true, discordName: row.discordTag || "Discord", discordId: row.discordId };
}

function issueMcCode(uuid, nick) {
  const parsed = readJson(mcCodesFile(), { codes: [] });
  const codes = (parsed.codes || []).filter((row) => !row.expiresAt || Date.parse(row.expiresAt) > Date.now() || !row.used);
  const existing = codes.find((row) => row.uuid === uuid && !row.used && Date.parse(row.expiresAt) > Date.now());
  if (existing) return { ok: true, code: existing.code, nick: existing.nick };
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let body = "";
  for (let i = 0; i < 6; i += 1) body += alphabet[crypto.randomInt(alphabet.length)];
  const row = {
    code: `MC-${body}`,
    uuid,
    nick,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    used: false
  };
  codes.push(row);
  writeJson(mcCodesFile(), { codes: codes.slice(-400) });
  return { ok: true, code: row.code, nick };
}

function sendWs(socket, type, payload) {
  if (!socket || socket.readyState !== 1) return;
  socket.send(JSON.stringify({ type, payload: payload || {} }));
}

function attachBridge(server) {
  let WebSocketServer;
  try {
    ({ WebSocketServer } = require("ws"));
  } catch {
    console.warn("[host] Brak pakietu ws — most Minecraft na tym porcie nie wstanie. yarn add ws");
    return;
  }
  const expected = bridgeSecret();
  if (!process.env.BRIDGE_SECRET) {
    console.warn("[host] Brak BRIDGE_SECRET w .env — używam sekretu z pluginu (wgraj .env).");
  }
  const wss = new WebSocketServer({ noServer: true });
  if (!attachBridge._ping) {
    attachBridge._ping = setInterval(() => {
      for (const client of pluginClients) {
        if (client.readyState === 1) {
          try {
            client.ping();
          } catch {
            /* ignore */
          }
        }
      }
    }, 15_000);
    if (typeof attachBridge._ping.unref === "function") attachBridge._ping.unref();
  }
  server.on("upgrade", (request, socket, head) => {
    const host = request.headers.host || "localhost";
    const url = new URL(request.url || "/", `http://${host}`);
    if (url.pathname !== "/bridge") {
      socket.destroy();
      return;
    }
    const header = request.headers["x-bridge-secret"];
    const fromHeader = Array.isArray(header) ? header[0] : header || "";
    const auth = String(request.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const secret = url.searchParams.get("secret") || fromHeader || auth;
    if (!expected || secret !== expected) {
      console.warn("[host] Most odrzucony — zły BRIDGE_SECRET (plugin config.yml vs .env).");
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      pluginClients.add(ws);
      console.log("[host] Plugin Minecraft połączony z mostem.");
      ws.on("close", () => {
        pluginClients.delete(ws);
        console.warn("[host] Plugin Minecraft rozłączył most.");
      });
      ws.on("message", (raw) => {
        let msg;
        try {
          msg = JSON.parse(String(raw));
        } catch {
          return;
        }
        const type = msg.type || "";
        const payload = msg.payload || {};
        if (type === "hello") {
          sendWs(ws, "helloAck", { ok: true });
          return;
        }
        if (type === "link") {
          const result = redeemVerifyKey(payload.code, payload.uuid, payload.nick);
          sendWs(ws, "linkResult", {
            ok: result.ok,
            uuid: payload.uuid,
            nick: payload.nick,
            discordName: result.discordName || "",
            reason: result.reason || ""
          });
          return;
        }
        if (type === "issueMcCode") {
          const issued = issueMcCode(payload.uuid, payload.nick);
          sendWs(ws, "mcCode", {
            ok: issued.ok,
            uuid: payload.uuid,
            nick: payload.nick,
            code: issued.code || "",
            reason: issued.reason || ""
          });
        }
      });
    });
  });
}

function startBridgePort() {
  const mainPort = Number(process.env.SERVER_PORT || process.env.PORT || process.env.WEB_PORT || 26043);
  const bridgePort = Number(process.env.BRIDGE_PORT || 4000);
  if (!bridgePort || bridgePort === mainPort) return;
  const extra = http.createServer((req, res) => {
    if ((req.url || "").startsWith("/health")) {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("bridge");
      return;
    }
    res.writeHead(404).end("bridge");
  });
  attachBridge(extra);
  extra.listen(bridgePort, "0.0.0.0", () => {
    console.log(`[host] Most Minecraft: ws://0.0.0.0:${bridgePort}/bridge`);
  });
  extra.on("error", (err) => {
    console.warn(`[host] Port mostu ${bridgePort}: ${err.message} — plugin może użyć portu strony`);
  });
}

async function handleApi(req, res, url) {
  if (url.pathname === "/api/me" && req.method === "GET") {
    json(res, 200, { ...identity(req), staff: isStaff(req) });
    return;
  }

  if (!isStaff(req) && !isApiKey(req)) {
    json(res, 403, { error: "Tylko administracja." });
    return;
  }

  const mcPath = url.pathname.replace(/^\/api/, "");
  const mc = mcPath.match(/^\/minecraft\/(kick|ban|unban|mute|unmute|whitelist)$/);
  if (mc && req.method === "POST") {
    const body = await readBody(req);
    if (![...pluginClients].some((socket) => socket.readyState === 1)) {
      json(res, 503, { error: "Most Minecraft jest rozłączony. Plugin musi łapać ws://strona:26043/bridge." });
      return;
    }
    let type = mc[1];
    if (type === "whitelist") {
      type = body.action === "remove" || body.action === "del" ? "whitelistRemove" : "whitelistAdd";
    }
    sendToPlugin(type, body);
    json(res, 200, { ok: true });
    return;
  }
  if (url.pathname === "/api/rekrutacja" && req.method === "GET") {
    const me = identity(req);
    const applications = readJson(recruitFile(), { applications: [] }).applications || [];
    const staff = isStaff(req);
    const mine = me.id ? applications.filter((row) => row.userId === me.id) : [];
    return json(res, 200, {
      requirements: REQUIREMENTS,
      staff,
      me,
      mine,
      applications: staff ? applications : mine
    });
  }

  const decide = url.pathname.match(/^\/api\/rekrutacja\/([a-f0-9]+)\/decide$/);
  if (decide && req.method === "POST") {
    if (!isStaff(req)) {
      json(res, 403, { error: "Tylko administracja potwierdza podania." });
      return;
    }
    const body = await readBody(req);
    const action = body.action === "accept" || body.action === "accepted" ? "accepted" : "rejected";
    const parsed = readJson(recruitFile(), { applications: [] });
    const applications = parsed.applications || [];
    const app = applications.find((row) => row.id === decide[1]);
    if (!app) {
      json(res, 404, { error: "Nie znaleziono podania." });
      return;
    }
    const me = identity(req);
    app.status = action;
    app.decidedBy = me.id;
    app.decidedByName = me.name || me.id;
    app.decidedAt = new Date().toISOString();
    app.discordSynced = false;
    writeJson(recruitFile(), { applications });
    json(res, 200, { ok: true, application: app });
    return;
  }

  if (url.pathname === "/api/admin/overview" && req.method === "GET") {
    const status = readJson(statusFile(), {});
    const keys = readJson(verifyFile(), { keys: [] }).keys || [];
    const codes = readJson(mcCodesFile(), { codes: [] }).codes || [];
    const apps = readJson(recruitFile(), { applications: [] }).applications || [];
    const { store } = firstGuildStore();
    return json(res, 200, {
      bot: {
        ready: Boolean(status.ready),
        tag: status.botTag || null,
        id: status.botId || null,
        music: status.music || null,
        updatedAt: status.updatedAt || null
      },
      guilds: status.guilds || [],
      setup: {
        tickets: false,
        verify: false,
        link: false,
        recruitment: false,
        welcome: false,
        goodbye: false,
        logs: false,
        ...(status.setup || {})
      },
      counts: {
        keys: keys.length,
        keysUsed: keys.filter((row) => row.used).length,
        mcCodes: codes.length,
        recruitPending: apps.filter((row) => row.status === "pending").length,
        recruitAll: apps.length,
        shopItems: (readJson(path.join(DATA_DIR, "shop-items.json"), { items: [] }).items || []).length,
        commands: Object.keys(readJson(path.join(DATA_DIR, "command-settings.json"), { commands: {} }).commands || {}).length,
        players: new Set(keys.map((row) => row.discordId).filter(Boolean)).size
      },
      storage: fs.existsSync(DATA_DIR) ? "online" : "brak katalogu data",
      automod: { ...(status.automod || {}), ...(store.automod || {}) },
      discord: store.discord || {}
    });
  }

  if (url.pathname === "/api/admin/keys" && req.method === "GET") {
    const keys = readJson(verifyFile(), { keys: [] }).keys || [];
    const codes = readJson(mcCodesFile(), { codes: [] }).codes || [];
    return json(res, 200, { keys: keys.slice(-80).reverse(), mcCodes: codes.slice(-80).reverse() });
  }

  if (url.pathname === "/api/admin/automod" && req.method === "GET") {
    const status = readJson(statusFile(), {});
    const { store } = firstGuildStore();
    return json(res, 200, { automod: { ...(status.automod || {}), ...(store.automod || {}) }, labels: AUTOMOD_KEYS });
  }

  if (url.pathname === "/api/admin/automod" && req.method === "PUT") {
    const body = await readBody(req);
    const { id, store, data } = firstGuildStore();
    if (!id) {
      json(res, 400, { error: "Brak gildii — bot musi być na serwerze i po /setup." });
      return;
    }
    const next = { ...(store.automod || {}) };
    for (const [key] of AUTOMOD_KEYS) {
      if (typeof body[key] === "boolean") next[key] = body[key];
    }
    if (typeof body.timeoutSeconds === "number") next.timeoutSeconds = body.timeoutSeconds;
    data.guilds = data.guilds || {};
    data.guilds[id] = { discord: store.discord || {}, automod: next };
    writeGuildSettings(data);
    json(res, 200, { ok: true, automod: next });
    return;
  }

  if (url.pathname === "/api/admin/regulamin" && req.method === "GET") {
    const doc = readRegulaminDoc();
    return json(res, 200, { sections: doc.sections || [], updatedAt: doc.updatedAt || null, updatedBy: doc.updatedBy || null });
  }

  if (url.pathname === "/api/admin/regulamin" && req.method === "PUT") {
    const body = await readBody(req);
    const incoming = Array.isArray(body.sections) ? body.sections : [];
    const sections = incoming
      .slice(0, 10)
      .map((row, index) => ({
        id: String(row.id || `s${index + 1}`).slice(0, 40),
        title: String(row.title || "").slice(0, 256),
        body: String(row.body || "").slice(0, 4000),
        color: String(row.color || "forest").slice(0, 16)
      }))
      .filter((row) => row.title || row.body);
    if (!sections.length) {
      json(res, 400, { error: "Regulamin nie może być pusty." });
      return;
    }
    const me = identity(req);
    const doc = {
      sections,
      updatedAt: new Date().toISOString(),
      updatedBy: me.name || me.id || "panel"
    };
    writeJson(regulaminFile(), doc);
    json(res, 200, { ok: true, sections: doc.sections, updatedAt: doc.updatedAt });
    return;
  }

  const { panelApi } = require("./host-panel-api.js");
  if (
    await panelApi({
      req,
      res,
      url,
      json,
      readBody,
      readJson,
      writeJson,
      DATA_DIR,
      identity,
      firstGuildStore,
      writeGuildSettings
    })
  ) {
    return;
  }

  json(res, 404, { error: "Nie znaleziono." });
}

module.exports = { attachBridge, startBridgePort, handleApi, parseCookies, isStaff };

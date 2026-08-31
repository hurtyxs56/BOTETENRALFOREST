"use strict";

const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const crypto = require("node:crypto");
const path = require("node:path");
const { URL } = require("node:url");
const { attachBridge, startBridgePort, handleApi, isStaff } = require("./host-bridge.js");

const SITE_DIR = path.join(__dirname, "public-site");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8"
};

const ROUTES = {
  "/": "index.html",
  "/index.html": "index.html",
  "/funkcje": "funkcje.html",
  "/funkcje/": "funkcje.html",
  "/funkcje.html": "funkcje.html",
  "/komendy": "komendy.html",
  "/komendy/": "komendy.html",
  "/komendy.html": "komendy.html",
  "/discord": "discord.html",
  "/discord/": "discord.html",
  "/zapros": "discord.html",
  "/panel": "panel.html",
  "/panel/": "panel.html",
  "/panel/commands": "panel.html",
  "/panel/shop": "panel.html",
  "/panel/tickets": "panel.html",
  "/panel/autorole": "panel.html",
  "/panel/voice-time": "panel.html",
  "/panel/top-time": "panel.html",
  "/panel/settings": "panel.html",
  "/panel/players": "panel.html",
  "/login": "gate.html",
  "/rekrutacja": "rekrutacja.html",
  "/rekrutacja/": "rekrutacja.html",
  "/rekrutacja.html": "rekrutacja.html"
};

function requestOrigin(req) {
  const forwarded = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim();
  const proto = forwarded || (req.socket && req.socket.encrypted ? "https" : "http");
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0]
    .trim();
  if (host) return `${proto}://${host}`.replace(/\/$/, "");
  return String(process.env.PUBLIC_WEB_URL || "").replace(/\/$/, "");
}

function callbackUri(origin) {
  const base = String(origin || publicBase() || "").replace(/\/$/, "");
  return `${base}/oauth/callback`;
}

function publicBase() {
  return String(process.env.PUBLIC_WEB_URL || "").replace(/\/$/, "");
}

function loginRedirectUri(req) {
  return callbackUri(req ? requestOrigin(req) : publicBase());
}

/** Tylko dodawanie bota — NIE używać jako Panel / logowanie. */
function botInviteUrl() {
  const clientId = process.env.DISCORD_CLIENT_ID || "";
  if (!clientId) return "/panel";
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: "8",
    scope: "bot applications.commands",
    integration_type: "0"
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

function userLoginUrl(state, redirectUri) {
  const clientId = process.env.DISCORD_CLIENT_ID || "";
  if (!clientId) return "/";
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify guilds",
    state
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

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

function postForm(pathname, body) {
  const payload = body.toString();
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "discord.com",
        path: pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(payload)
        }
      },
      (res) => {
        let data = "";
        res.on("data", (c) => {
          data += c;
        });
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode || 0, json: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode || 0, json: {} });
          }
        });
      }
    );
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

function getJson(pathname, token) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "discord.com",
        path: pathname,
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
      },
      (res) => {
        let data = "";
        res.on("data", (c) => {
          data += c;
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve({});
          }
        });
      }
    );
    req.on("error", reject);
    req.end();
  });
}

function hasGuildStaffPerm(guild) {
  if (!guild || typeof guild !== "object") return false;
  if (guild.owner) return true;
  try {
    const perms = BigInt(guild.permissions || "0");
    const ADMIN = 8n;
    const MANAGE_GUILD = 32n;
    return (perms & ADMIN) === ADMIN || (perms & MANAGE_GUILD) === MANAGE_GUILD;
  } catch {
    return false;
  }
}

async function memberIsStaff(userId, userToken) {
  const extra = String(process.env.STAFF_DISCORD_IDS || process.env.DISCORD_OWNER_ID || "")
    .split(/[,\s]+/)
    .filter(Boolean);
  if (extra.includes(userId)) return true;
  const statusPath = path.join(__dirname, "discord-bot", "data", "panel-status.json");
  let status = {};
  try {
    status = JSON.parse(fs.readFileSync(statusPath, "utf8"));
  } catch {
    status = {};
  }
  if (Array.isArray(status.staffUserIds) && status.staffUserIds.includes(userId)) return true;
  const botGuildIds = new Set((status.guilds || []).map((row) => row.id).filter(Boolean));
  if (process.env.DISCORD_GUILD_ID) botGuildIds.add(process.env.DISCORD_GUILD_ID);
  const guilds = await getJson("/api/users/@me/guilds?limit=200", userToken);
  const list = Array.isArray(guilds) ? guilds : [];
  if (!botGuildIds.size) {
    const want = String(process.env.SERVER_NAME || "Eternal Forest").toLowerCase();
    return list.some((guild) => String(guild.name || "").toLowerCase() === want && hasGuildStaffPerm(guild));
  }
  return list.some((guild) => botGuildIds.has(guild.id) && hasGuildStaffPerm(guild));
}

function sendGate(req, res, extraQuery) {
  const file = path.join(SITE_DIR, "gate.html");
  fs.readFile(file, "utf8", (err, html) => {
    if (err) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Tylko administracja.");
      return;
    }
    let out = inject(html, req);
    if (extraQuery === "denied") {
      out = out.replace(
        "{{DENIED}}",
        '<p class="moss" style="color:#e08a8a">To konto nie jest administracją. Gracze nie mają wstępu.</p>'
      );
    } else if (extraQuery === "secret") {
      out = out.replace(
        "{{DENIED}}",
        '<p class="moss" style="color:#e08a8a">Ustaw DISCORD_CLIENT_SECRET w .env na GAMEHOST, potem restart.</p>'
      );
    } else if (extraQuery === "oauth") {
      out = out.replace(
        "{{DENIED}}",
        '<p class="moss" style="color:#e08a8a">Discord odrzucił logowanie. Wklej poniższy redirect_uri 1:1 w Developer Portal.</p>'
      );
    } else {
      out = out.replace("{{DENIED}}", "");
    }
    res.writeHead(extraQuery === "denied" ? 403 : 200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(out);
  });
}

function inject(html, req) {
  const cookies = parseCookies(req.headers.cookie);
  const user = cookies.ef_name || "";
  const userId = cookies.ef_id || "";
  const avatar = cookies.ef_avatar || "";
  const redirect = loginRedirectUri(req);
  const hasSecret = Boolean(String(process.env.DISCORD_CLIENT_SECRET || "").trim());
  const secretHint = hasSecret
    ? ""
    : `<p class="moss" style="color:#e08a8a">Brak <code>DISCORD_CLIENT_SECRET</code> w .env — bez tego Discord nie dokończy logowania. Wklej Client Secret z Developer Portal.</p>`;
  const userBox = user
    ? `<p class="moss" style="margin:0">Zalogowano jako <strong>${user.replace(/[<>&]/g, "")}</strong></p>`
    : `<a class="btn btn-discord" href="/login">Zaloguj Discordem</a>`;
  return html
    .replaceAll("{{INVITE}}", botInviteUrl())
    .replaceAll("{{PANEL}}", "/panel")
    .replaceAll("{{LOGIN}}", "/login")
    .replaceAll("{{USER}}", user.replace(/[<>&]/g, ""))
    .replaceAll("{{USER_ID}}", userId.replace(/[<>&]/g, ""))
    .replaceAll("{{USER_AVATAR}}", avatar.replace(/[<>&"]/g, ""))
    .replaceAll("{{USER_BOX}}", userBox)
    .replaceAll("{{REDIRECT}}", redirect.replace(/[<>&]/g, ""))
    .replaceAll("{{SECRET_HINT}}", secretHint)
    .replaceAll("{{DISCORD}}", process.env.DISCORD_INVITE || "#")
    .replaceAll("{{NAME}}", process.env.SERVER_NAME || "Eternal Forest")
    .replaceAll("{{YEAR}}", String(new Date().getFullYear()));
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const mapped = ROUTES[decoded];
  const relative = mapped || decoded.replace(/^\/+/, "");
  const resolved = path.resolve(SITE_DIR, relative);
  if (!resolved.startsWith(SITE_DIR)) return null;
  return resolved;
}

function redirect(res, location, extraHeaders) {
  res.writeHead(302, { Location: location, ...extraHeaders });
  res.end();
}

function startHostSite() {
  const port = Number(process.env.SERVER_PORT || process.env.PORT || process.env.WEB_PORT || 26043);

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", "http://localhost");

    if (url.pathname === "/health" || url.pathname === "/healthz") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("ok");
      return;
    }

    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/minecraft/") || url.pathname === "/shop/products") {
      void handleApi(req, res, url).catch((error) => {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: error instanceof Error ? error.message : "Błąd API" }));
      });
      return;
    }

    if (url.pathname === "/login") {
      if (isStaff(req)) {
        redirect(res, "/panel");
        return;
      }
      if (!String(process.env.DISCORD_CLIENT_SECRET || "").trim()) {
        sendGate(req, res, "secret");
        return;
      }
      const origin = requestOrigin(req);
      const redirectUri = loginRedirectUri(req);
      const state = crypto.randomBytes(12).toString("hex");
      console.log(`[host] OAuth login redirect_uri=${redirectUri}`);
      redirect(res, userLoginUrl(state, redirectUri), {
        "Set-Cookie": [
          `ef_oauth=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`,
          `ef_origin=${encodeURIComponent(origin)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`
        ]
      });
      return;
    }

    if (url.pathname === "/logout") {
      redirect(res, "/", {
        "Set-Cookie": [
          "ef_name=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
          "ef_id=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
          "ef_avatar=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
          "ef_origin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
        ]
      });
      return;
    }

    if (url.pathname === "/oauth/callback") {
      const err = url.searchParams.get("error");
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const cookies = parseCookies(req.headers.cookie);
      if (err || !code) {
        sendGate(req, res, "oauth");
        return;
      }
      if (cookies.ef_oauth && state && cookies.ef_oauth !== state) {
        sendGate(req, res, "oauth");
        return;
      }
      const secret = process.env.DISCORD_CLIENT_SECRET || "";
      const clientId = process.env.DISCORD_CLIENT_ID || "";
      if (!secret || !clientId) {
        sendGate(req, res, "secret");
        return;
      }
      const origin = cookies.ef_origin ? decodeURIComponent(cookies.ef_origin) : requestOrigin(req);
      const redirectUri = callbackUri(origin);
      const body = new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri
      });
      void postForm("/api/oauth2/token", body)
        .then(async (tokenRes) => {
          const token = tokenRes.json.access_token;
          if (!token) {
            console.warn("[host] OAuth token:", tokenRes.json.error || tokenRes.status);
            sendGate(req, res, "oauth");
            return;
          }
          const me = await getJson("/api/users/@me", token);
          const name = me.global_name || me.username || "admin";
          const id = String(me.id || "");
          const staff = await memberIsStaff(id, token);
          if (!staff) {
            sendGate(req, res, "denied");
            return;
          }
          const avatar = me.avatar
            ? `https://cdn.discordapp.com/avatars/${id}/${me.avatar}.png?size=64`
            : `https://cdn.discordapp.com/embed/avatars/${Number(id) % 5}.png`;
          redirect(res, "/panel", {
            "Set-Cookie": [
              `ef_name=${encodeURIComponent(String(name).slice(0, 80))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
              `ef_id=${encodeURIComponent(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
              `ef_avatar=${encodeURIComponent(avatar)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
              "ef_oauth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
              "ef_origin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
            ]
          });
        })
        .catch((error) => {
          console.warn("[host] OAuth:", error instanceof Error ? error.message : error);
          sendGate(req, res, "oauth");
        });
      return;
    }

    const wantsPanel = url.pathname === "/panel" || url.pathname.startsWith("/panel/");
    if (wantsPanel && !isStaff(req)) {
      sendGate(req, res);
      return;
    }

    const filePath = safeFile(url.pathname);
    if (!filePath) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        if (wantsPanel && !isStaff(req)) {
          sendGate(req, res);
          return;
        }
        const fallback = path.join(SITE_DIR, "panel.html");
        fs.readFile(fallback, "utf8", (readErr, html) => {
          if (readErr) {
            res.writeHead(404).end("Not found");
            return;
          }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(inject(html, req));
        });
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const type = MIME[ext] || "application/octet-stream";
      if (ext === ".html") {
        const isPanelPage = path.basename(filePath) === "panel.html";
        if (isPanelPage && !isStaff(req)) {
          sendGate(req, res);
          return;
        }
        fs.readFile(filePath, "utf8", (readErr, html) => {
          if (readErr) {
            res.writeHead(500).end("Read error");
            return;
          }
          res.writeHead(200, { "Content-Type": type });
          res.end(inject(html, req));
        });
        return;
      }
      res.writeHead(200, { "Content-Type": type });
      fs.createReadStream(filePath).pipe(res);
    });
  });

  attachBridge(server);
  startBridgePort();
  server.listen(port, "0.0.0.0", () => {
    const publicUrl = process.env.PUBLIC_WEB_URL || `http://0.0.0.0:${port}`;
    console.log(`[host] Strona: ${publicUrl}`);
    console.log(`[host] Panel administracji: ${publicUrl}`);
    console.log(`[host] OAuth redirect (dodaj 1:1 w Discord Developer Portal): ${publicUrl}/oauth/callback`);
    if (!String(process.env.DISCORD_CLIENT_SECRET || "").trim()) {
      console.warn("[host] Brak DISCORD_CLIENT_SECRET — logowanie Discord nie zadziała.");
    }
  });
  server.on("error", (err) => {
    console.error("[host] HTTP:", err.message);
  });
  return server;
}

module.exports = { startHostSite };

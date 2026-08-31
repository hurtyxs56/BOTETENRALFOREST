"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

async function panelApi(ctx) {
  const { req, res, url, json, readBody, readJson, writeJson, DATA_DIR, identity, firstGuildStore, writeGuildSettings } = ctx;
  let body = {};
  if (req.method === "PUT" || req.method === "POST" || req.method === "DELETE") {
    const needs =
      url.pathname.startsWith("/api/admin/commands") ||
      url.pathname.startsWith("/api/admin/shop") ||
      url.pathname.startsWith("/api/admin/tickets") ||
      url.pathname.startsWith("/api/admin/autorole") ||
      url.pathname.startsWith("/api/admin/voice-time") ||
      url.pathname.startsWith("/api/admin/settings") ||
      url.pathname.startsWith("/api/admin/players");
    if (needs) {
      try {
        body = await readBody(req);
      } catch {
        json(res, 400, { error: "Niepoprawny JSON" });
        return true;
      }
    }
  }
  ctx.body = body;

  function file(name) {
    return path.join(DATA_DIR, name);
  }

  function load(name, fallback) {
    return readJson(file(name), fallback);
  }

  function save(name, data) {
    writeJson(file(name), data);
  }

  if ((url.pathname === "/shop/products" || url.pathname === "/api/shop/products") && req.method === "GET") {
    const items = load("shop-items.json", { items: [] }).items || [];
    json(res, 200, {
      products: items.map((row) => ({
        name: row.name,
        price: row.price,
        category: row.category,
        description: row.description,
        effect: row.effect
      }))
    });
    return true;
  }

  if (url.pathname === "/api/admin/commands" && req.method === "GET") {
    json(res, 200, { commands: load("command-settings.json", { commands: {} }).commands || {} });
    return true;
  }

  const cmdPut = url.pathname.match(/^\/api\/admin\/commands\/([a-z0-9-]+)$/);
  if (cmdPut && req.method === "PUT") {
    const name = cmdPut[1];
    const body = ctx.body;
    const data = load("command-settings.json", { commands: {} });
    data.commands = data.commands || {};
    const prev = data.commands[name] || { enabled: true, cooldown: 0 };
    data.commands[name] = {
      enabled: typeof body.enabled === "boolean" ? body.enabled : prev.enabled,
      cooldown: Number.isFinite(Number(body.cooldown)) ? Math.max(0, Number(body.cooldown)) : prev.cooldown
    };
    if (body.chance != null && body.chance !== "") data.commands[name].chance = Number(body.chance);
    if (body.min != null && body.min !== "") data.commands[name].min = Number(body.min);
    if (body.max != null && body.max !== "") data.commands[name].max = Number(body.max);
    save("command-settings.json", data);
    json(res, 200, { ok: true, command: data.commands[name] });
    return true;
  }

  if (url.pathname === "/api/admin/shop" && req.method === "GET") {
    json(res, 200, { items: load("shop-items.json", { items: [] }).items || [] });
    return true;
  }

  if (url.pathname === "/api/admin/shop" && req.method === "POST") {
    const body = ctx.body;
    const data = load("shop-items.json", { items: [] });
    data.items = data.items || [];
    const item = {
      id: crypto.randomBytes(6).toString("hex"),
      name: String(body.name || "").trim().slice(0, 80),
      price: Math.max(0, Number(body.price) || 0),
      category: String(body.category || "inne").trim().slice(0, 40),
      description: String(body.description || "").trim().slice(0, 500),
      effect: String(body.effect || "inne").trim().slice(0, 40),
      effectValue: String(body.effectValue || "").trim().slice(0, 120)
    };
    if (!item.name) {
      json(res, 400, { error: "Podaj nazwę przedmiotu." });
      return true;
    }
    data.items.push(item);
    save("shop-items.json", data);
    json(res, 200, { ok: true, item });
    return true;
  }

  const shopId = url.pathname.match(/^\/api\/admin\/shop\/([a-zA-Z0-9]+)$/);
  if (shopId && req.method === "PUT") {
    const body = ctx.body;
    const data = load("shop-items.json", { items: [] });
    const idx = (data.items || []).findIndex((row) => row.id === shopId[1]);
    if (idx < 0) {
      json(res, 404, { error: "Nie znaleziono przedmiotu." });
      return true;
    }
    data.items[idx] = {
      ...data.items[idx],
      name: String(body.name || data.items[idx].name).trim().slice(0, 80),
      price: Math.max(0, Number(body.price != null ? body.price : data.items[idx].price) || 0),
      category: String(body.category || data.items[idx].category).trim().slice(0, 40),
      description: String(body.description || data.items[idx].description).trim().slice(0, 500),
      effect: String(body.effect || data.items[idx].effect).trim().slice(0, 40),
      effectValue: String(body.effectValue != null ? body.effectValue : data.items[idx].effectValue).trim().slice(0, 120)
    };
    save("shop-items.json", data);
    json(res, 200, { ok: true, item: data.items[idx] });
    return true;
  }

  if (shopId && req.method === "DELETE") {
    const data = load("shop-items.json", { items: [] });
    data.items = (data.items || []).filter((row) => row.id !== shopId[1]);
    save("shop-items.json", data);
    json(res, 200, { ok: true });
    return true;
  }

  if (url.pathname === "/api/admin/tickets" && req.method === "GET") {
    const { store } = firstGuildStore();
    const d = store.discord || {};
    json(res, 200, {
      tickets: {
        enabled: d.ticketsEnabled !== false,
        ticketsCategoryId: d.ticketsCategoryId || "",
        ticketStaffRoleId: d.ticketStaffRoleId || "",
        logsChannelId: d.logsChannelId || "",
        ticketPanelChannelId: d.ticketPanelChannelId || "",
        ticketPanelTitle: d.ticketPanelTitle || "Ticket Easy HC",
        ticketButtonText: d.ticketButtonText || "Otwórz ticket",
        ticketButtonColor: d.ticketButtonColor || "success",
        ticketPanelDescription: d.ticketPanelDescription || ""
      }
    });
    return true;
  }

  if (url.pathname === "/api/admin/tickets" && req.method === "PUT") {
    const body = ctx.body;
    const { id, store, data } = firstGuildStore();
    if (!id) {
      json(res, 400, { error: "Brak gildii — bot musi być na serwerze i po /setup." });
      return true;
    }
    const d = { ...(store.discord || {}) };
    if (typeof body.enabled === "boolean") d.ticketsEnabled = body.enabled;
    if (body.ticketsCategoryId != null) d.ticketsCategoryId = String(body.ticketsCategoryId).trim();
    if (body.ticketStaffRoleId != null) d.ticketStaffRoleId = String(body.ticketStaffRoleId).trim();
    if (body.logsChannelId != null) d.logsChannelId = String(body.logsChannelId).trim();
    if (body.ticketPanelChannelId != null) d.ticketPanelChannelId = String(body.ticketPanelChannelId).trim();
    if (body.ticketPanelTitle != null) d.ticketPanelTitle = String(body.ticketPanelTitle).slice(0, 120);
    if (body.ticketButtonText != null) d.ticketButtonText = String(body.ticketButtonText).slice(0, 80);
    if (body.ticketButtonColor != null) d.ticketButtonColor = String(body.ticketButtonColor);
    if (body.ticketPanelDescription != null) d.ticketPanelDescription = String(body.ticketPanelDescription).slice(0, 2000);
    data.guilds = data.guilds || {};
    data.guilds[id] = { discord: d, automod: store.automod || {} };
    writeGuildSettings(data);
    json(res, 200, { ok: true, tickets: d });
    return true;
  }

  if (url.pathname === "/api/admin/tickets/send" && req.method === "POST") {
    save("ticket-send.json", { at: new Date().toISOString(), by: identity(req).name || identity(req).id });
    json(res, 200, { ok: true });
    return true;
  }

  if (url.pathname === "/api/admin/autorole" && req.method === "GET") {
    const { store } = firstGuildStore();
    const d = store.discord || {};
    json(res, 200, {
      autorole: {
        enabled: Boolean(d.autoroleEnabled),
        roleId: d.autoroleRoleId || d.playerRoleId || d.verifiedRoleId || ""
      }
    });
    return true;
  }

  if (url.pathname === "/api/admin/autorole" && req.method === "PUT") {
    const body = ctx.body;
    const { id, store, data } = firstGuildStore();
    if (!id) {
      json(res, 400, { error: "Brak gildii — bot musi być na serwerze i po /setup." });
      return true;
    }
    const d = { ...(store.discord || {}) };
    if (typeof body.enabled === "boolean") d.autoroleEnabled = body.enabled;
    if (body.roleId != null) d.autoroleRoleId = String(body.roleId).trim();
    data.guilds = data.guilds || {};
    data.guilds[id] = { discord: d, automod: store.automod || {} };
    writeGuildSettings(data);
    json(res, 200, { ok: true, autorole: { enabled: d.autoroleEnabled, roleId: d.autoroleRoleId } });
    return true;
  }

  if (url.pathname === "/api/admin/voice-time" && req.method === "GET") {
    const data = load("voice-time.json", {
      settings: {
        enabled: true,
        reportChannelId: "",
        notifyJoinLeave: false,
        notifyServer: false,
        weeklyRanking: true,
        monthlyRanking: true,
        rewards: { 1: "", 2: "", 3: "" }
      }
    });
    json(res, 200, { settings: data.settings || {} });
    return true;
  }

  if (url.pathname === "/api/admin/voice-time" && req.method === "PUT") {
    const body = ctx.body;
    const data = load("voice-time.json", { settings: {}, sessions: {}, users: {} });
    data.settings = data.settings || {};
    data.settings.rewards = data.settings.rewards || { 1: "", 2: "", 3: "" };
    if (typeof body.enabled === "boolean") data.settings.enabled = body.enabled;
    if (body.reportChannelId != null) data.settings.reportChannelId = String(body.reportChannelId).trim();
    if (typeof body.notifyJoinLeave === "boolean") data.settings.notifyJoinLeave = body.notifyJoinLeave;
    if (typeof body.notifyServer === "boolean") data.settings.notifyServer = body.notifyServer;
    if (typeof body.weeklyRanking === "boolean") data.settings.weeklyRanking = body.weeklyRanking;
    if (typeof body.monthlyRanking === "boolean") data.settings.monthlyRanking = body.monthlyRanking;
    if (body.rewards) {
      data.settings.rewards = {
        1: String(body.rewards[1] ?? data.settings.rewards[1] ?? ""),
        2: String(body.rewards[2] ?? data.settings.rewards[2] ?? ""),
        3: String(body.rewards[3] ?? data.settings.rewards[3] ?? "")
      };
    }
    save("voice-time.json", data);
    json(res, 200, { ok: true, settings: data.settings });
    return true;
  }

  if (url.pathname === "/api/admin/top-time" && req.method === "GET") {
    const period = url.searchParams.get("period") || "week";
    const data = load("voice-time.json", { users: {} });
    const key = period === "month" ? "month" : period === "all" ? "all" : "week";
    const ranking = Object.entries(data.users || {})
      .map(([id, row]) => ({
        id,
        displayName: row.displayName || "Gracz",
        username: row.username || "",
        avatar: row.avatar || "",
        time: Number(row[key]) || 0
      }))
      .filter((row) => row.time > 0)
      .sort((a, b) => b.time - a.time)
      .slice(0, 50);
    json(res, 200, { period: key, ranking });
    return true;
  }

  if (url.pathname === "/api/admin/settings" && req.method === "GET") {
    const eco = load("economy.json", {
      settings: { symbol: "$", symbolPosition: "before", startWallet: 0, startBank: 0, tax: 0 }
    });
    json(res, 200, { settings: eco.settings || {} });
    return true;
  }

  if (url.pathname === "/api/admin/settings" && req.method === "PUT") {
    const body = ctx.body;
    const eco = load("economy.json", { settings: {}, players: {} });
    eco.settings = eco.settings || {};
    if (typeof body.symbol === "string" && body.symbol.trim()) eco.settings.symbol = body.symbol.trim().slice(0, 8);
    if (body.symbolPosition === "before" || body.symbolPosition === "after") eco.settings.symbolPosition = body.symbolPosition;
    if (body.startWallet != null) eco.settings.startWallet = Math.max(0, Number(body.startWallet) || 0);
    if (body.startBank != null) eco.settings.startBank = Math.max(0, Number(body.startBank) || 0);
    if (body.tax != null) eco.settings.tax = Math.min(100, Math.max(0, Number(body.tax) || 0));
    save("economy.json", eco);
    json(res, 200, { ok: true, settings: eco.settings });
    return true;
  }

  if (url.pathname === "/api/admin/players" && req.method === "GET") {
    const keys = readJson(file("verify-keys.json"), { keys: [] }).keys || [];
    const eco = load("economy.json", {
      settings: { startWallet: 0, startBank: 0, symbol: "$" },
      players: {}
    });
    const byId = {};
    for (const row of keys) {
      if (!row.discordId) continue;
      byId[row.discordId] = {
        discordId: row.discordId,
        discordTag: row.discordTag || row.discordId,
        nick: row.nick || "",
        avatar: `https://cdn.discordapp.com/embed/avatars/${Number(row.discordId) % 5}.png`,
        wallet: eco.settings.startWallet || 0,
        bank: eco.settings.startBank || 0
      };
    }
    for (const [id, row] of Object.entries(eco.players || {})) {
      byId[id] = {
        discordId: id,
        discordTag: row.discordTag || (byId[id] && byId[id].discordTag) || id,
        nick: row.nick || (byId[id] && byId[id].nick) || "",
        avatar: row.avatar || (byId[id] && byId[id].avatar) || "",
        wallet: Number(row.wallet) || 0,
        bank: Number(row.bank) || 0
      };
    }
    json(res, 200, {
      symbol: (eco.settings && eco.settings.symbol) || "$",
      symbolPosition: (eco.settings && eco.settings.symbolPosition) || "before",
      players: Object.values(byId)
    });
    return true;
  }

  const playerPut = url.pathname.match(/^\/api\/admin\/players\/(\d+)$/);
  if (playerPut && req.method === "PUT") {
    const body = ctx.body;
    const id = playerPut[1];
    const eco = load("economy.json", { settings: { startWallet: 0, startBank: 0 }, players: {} });
    eco.players = eco.players || {};
    const prev = eco.players[id] || {
      discordId: id,
      discordTag: body.discordTag || id,
      nick: body.nick || "",
      avatar: "",
      wallet: eco.settings.startWallet || 0,
      bank: eco.settings.startBank || 0
    };
    if (body.wallet != null) prev.wallet = Math.max(0, Number(body.wallet) || 0);
    if (body.bank != null) prev.bank = Math.max(0, Number(body.bank) || 0);
    if (body.discordTag) prev.discordTag = String(body.discordTag);
    if (body.nick != null) prev.nick = String(body.nick);
    eco.players[id] = prev;
    save("economy.json", eco);
    json(res, 200, { ok: true, player: prev });
    return true;
  }

  if (url.pathname === "/api/admin/players/reset" && req.method === "POST") {
    const eco = load("economy.json", { settings: {}, players: {} });
    eco.players = {};
    save("economy.json", eco);
    json(res, 200, { ok: true });
    return true;
  }

  if (url.pathname === "/api/admin/overview" && req.method === "GET") {
    return false;
  }

  return false;
}

module.exports = { panelApi };

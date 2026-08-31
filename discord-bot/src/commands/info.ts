import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  type ChatInputCommandInteraction
} from "discord.js";
import { api, apiSafe } from "../lib/api.js";
import { COLOR, embed, respond } from "../lib/embeds.js";
import { formatPlaytime } from "../lib/duration.js";
import { config } from "../config.js";
import { requireStaff } from "../lib/permissions.js";
import type { McPlayer, McStatus } from "../types.js";
import { listShopItems } from "../lib/shop-store.js";

export async function cmdHelp(interaction: ChatInputCommandInteraction) {
  const e = embed("Pomoc — Easy HC", "Bot Eternal Forest. Świat: **Easy Hardcore** — jedno życie, trudność Easy.").addFields(
    { name: "Serwer", value: "`/status` `/server` `/online` `/version` `/leaderboard` `/shop` `/ranks`", inline: false },
    { name: "Konto", value: "`/setup` weryfikacja: matma = Gracz · kanał **klucz**: kod DC→MC albo MC→DC · `/link` `/unlink` `/profile`", inline: false },
    { name: "Społeczność", value: "`/ticket` `/giveaway` `/event` · weryfikacja: cyfra+cyfra · rekrutacja na kanale", inline: false },
    { name: "Moderacja Discord", value: "`/ban` `/unban` `/kick` `/timeout` `/warn` `/warnings` `/clear`", inline: false },
    { name: "Minecraft", value: "`/mc ban|kick|mute|unban|whitelist`", inline: false },
    { name: "Muzyka", value: "`/music play` — YouTube (bez logowania), Spotify, SoundCloud.", inline: false },
    { name: "Administracja", value: "`/setup` `/panel` — panel tylko dla ekipy, nie dla graczy", inline: false }
  );
  await respond(interaction, { embeds: [e], flags: MessageFlags.Ephemeral });
}

export async function cmdPanel(interaction: ChatInputCommandInteraction) {
  requireStaff(interaction);
  const url = `${config.publicWebUrl.replace(/\/$/, "")}/panel`;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Panel administracji").setURL(url)
  );
  await respond(interaction, {
    embeds: [
      embed("Panel administracji", "Tylko ekipa. Gracze nie mają wstępu na stronę.")
        .addFields({ name: "Adres", value: url, inline: false })
    ],
    components: [row],
    flags: MessageFlags.Ephemeral
  });
}

export async function cmdStatus(interaction: ChatInputCommandInteraction) {
  const s = await api<McStatus>("/status");
  const e = embed(s.name || config.serverName)
    .setColor(s.online ? COLOR.ok : COLOR.err)
    .addFields(
      { name: "Status", value: s.online ? "Online" : "Offline", inline: true },
      { name: "Gracze", value: `${s.playerCount ?? 0}/${s.maxPlayers ?? 0}`, inline: true },
      { name: "Wersja", value: s.version || "—", inline: true },
      { name: "TPS", value: s.tps != null ? String(s.tps) : "—", inline: true }
    );
  await respond(interaction, { embeds: [e] });
}

export async function cmdServer(interaction: ChatInputCommandInteraction) {
  const s = await api<McStatus>("/server");
  const e = embed(s.name || config.serverName, s.online ? "Easy HC online." : "Serwer Easy HC jest offline.")
    .setColor(s.online ? COLOR.ok : COLOR.warn)
    .addFields(
      { name: "Wersja", value: s.version || "—", inline: true },
      { name: "Gracze", value: `${s.playerCount ?? 0}/${s.maxPlayers ?? 0}`, inline: true },
      { name: "TPS / MSPT", value: `${s.tps ?? "—"} / ${s.mspt ?? "—"}`, inline: true },
      { name: "RAM", value: s.ramUsedMb != null ? `${s.ramUsedMb}/${s.ramMaxMb ?? "?"} MB` : "—", inline: true },
      {
        name: "Łącznie w bazie",
        value: s.totals
          ? `${s.totals.players ?? 0} graczy, ${formatPlaytime(s.totals.playtimeMs)} gry, ${s.totals.kills ?? 0} killi`
          : "—",
        inline: false
      }
    );
  await respond(interaction, { embeds: [e] });
}

export async function cmdOnline(interaction: ChatInputCommandInteraction) {
  const live = await api<{ players?: Array<{ nick: string; rank?: string }> }>("/players/online");
  const players = live.players || [];
  const list = players.length
    ? players.map((p) => `• **${p.nick}**${p.rank ? ` (${p.rank})` : ""}`).join("\n")
    : "Nikt nie jest online.";
  await respond(interaction, {
    embeds: [embed(`Online (${players.length})`, list.slice(0, 4000), players.length ? COLOR.ok : COLOR.info)]
  });
}

export async function cmdIp(interaction: ChatInputCommandInteraction) {
  requireStaff(interaction);
  await respond(interaction, {
    embeds: [
      embed("IP ukryte", "Adres Minecraft nie jest pokazywany na czacie ani w panelu gracza. Staff zna go z hostingu.")
    ],
    flags: MessageFlags.Ephemeral
  });
}

export async function cmdVersion(interaction: ChatInputCommandInteraction) {
  const s = await api<McStatus>("/status");
  await respond(interaction, { embeds: [embed("Wersja", s.version || "—")] });
}

export async function cmdLeaderboard(interaction: ChatInputCommandInteraction) {
  const category = interaction.options.getString("kategoria") || "playtime";
  const data = await api<{ category: string; players: McPlayer[] }>("/leaderboard", { query: { category } });
  const lines = (data.players || []).slice(0, 15).map((p, i) => {
    const stat =
      category === "kills"
        ? `${p.kills ?? 0} killi`
        : category === "economy"
          ? `${p.balance ?? 0}`
          : category === "achievements"
            ? `${p.achievements ?? 0}`
            : formatPlaytime(p.playtimeMs);
    return `**${i + 1}.** ${p.nick} — ${stat}`;
  });
  await respond(interaction, {
    embeds: [embed(`Ranking — ${data.category}`, lines.join("\n") || "Brak danych.")]
  });
}

export async function cmdShop(interaction: ChatInputCommandInteraction) {
  const local = listShopItems();
  const lines = local.length
    ? local.slice(0, 20).map((p) => `• **${p.name}** — ${p.price}${p.category ? ` (${p.category})` : ""}`)
    : [];
  if (!lines.length) {
    const data = await apiSafe<{ products: Array<{ name: string; price: unknown; currency?: string; category?: string }> }>(
      "/shop/products"
    );
    const remote = (data?.products || []).slice(0, 20).map(
      (p) => `• **${p.name}** — ${p.price} ${p.currency || ""}${p.category ? ` (${p.category})` : ""}`
    );
    await respond(interaction, {
      embeds: [embed("Sklep", remote.join("\n") || "Brak przedmiotów. Dodaj je w panelu → Sklep.")]
    });
    return;
  }
  await respond(interaction, { embeds: [embed("Sklep", lines.join("\n"))] });
}

export async function cmdRanks(interaction: ChatInputCommandInteraction) {
  const data = await api<{ ranks: Array<{ mcRank: string; discordRole: string; color?: string; priority?: number }> }>(
    "/ranks"
  );
  const lines = (data.ranks || []).map((r) => `• **${r.mcRank}** → <@&${r.discordRole}>`);
  await respond(interaction, { embeds: [embed("Rangi", lines.join("\n") || "Brak mapowania rang.")] });
}

export async function cmdPlayer(interaction: ChatInputCommandInteraction) {
  const nick = interaction.options.getString("nick", true).trim();
  const data = await api<{ player: McPlayer }>(`/players/nick/${encodeURIComponent(nick)}`);
  const p = data.player;
  const e = embed(p.nick)
    .addFields(
      { name: "Ranga", value: p.rank || "GRACZ", inline: true },
      { name: "Online", value: p.online ? "Tak" : "Nie", inline: true },
      { name: "Ban", value: p.banned ? "Tak" : "Nie", inline: true },
      { name: "Czas gry", value: formatPlaytime(p.playtimeMs), inline: true },
      { name: "Kille / zgony", value: `${p.kills ?? 0} / ${p.deaths ?? 0}`, inline: true },
      { name: "Saldo", value: String(p.balance ?? 0), inline: true }
    );
  if (p.link?.discordId) e.addFields({ name: "Discord", value: `<@${p.link.discordId}>`, inline: true });
  await respond(interaction, { embeds: [e] });
}

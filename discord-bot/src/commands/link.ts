import { MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import { api } from "../lib/api.js";
import { embed, okEmbed, respond, COLOR } from "../lib/embeds.js";

/**
 * Linkowanie NIE używa POST /link/request — ten endpoint wymaga sesji gracza.
 * Bot jest klientem serwisowym (API_KEY = OWNER). Używamy POST /link/discord.
 */
export async function cmdLink(interaction: ChatInputCommandInteraction) {
  const nick = interaction.options.getString("nick")?.trim();
  const discordId = interaction.user.id;

  if (!nick) {
    const profile = await api<{
      link?: { minecraftNick: string } | null;
      pendingCode?: { code: string; nick: string; expiresAt: string } | null;
    }>(`/profile/discord/${discordId}`, { discordId });
    if (profile.link) {
      await respond(interaction, {
        embeds: [okEmbed("Konto połączone", `Powiązany nick: **${profile.link.minecraftNick}**`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    if (profile.pendingCode) {
      await respond(interaction, {
        embeds: [
          embed(
            "Kod oczekuje na potwierdzenie",
            `Nick: **${profile.pendingCode.nick}**\nWpisz na serwerze: \`/link ${profile.pendingCode.code}\``
          )
        ],
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    await respond(interaction, {
      embeds: [
        embed(
          "Połącz konto",
          "Użyj `/link nick:TwojNick` — otrzymasz kod do wpisania na serwerze Minecraft (`/link KOD`)."
        )
      ],
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const result = await api<{ code: string; expiresInMinutes: number; instruction: string }>("/link/discord", {
    method: "POST",
    discordId,
    body: { discordId, nick }
  });
  await respond(interaction, {
    embeds: [
      embed("Kod powiązania", `${result.instruction}\nKod wygasa za **${result.expiresInMinutes} min**.`, COLOR.ok)
        .addFields({ name: "Kod", value: `\`${result.code}\`` })
    ],
    flags: MessageFlags.Ephemeral
  });
}

export async function cmdUnlink(interaction: ChatInputCommandInteraction) {
  const discordId = interaction.user.id;
  const result = await api<{ ok: boolean; unlinked?: boolean }>("/link/unlink-discord", {
    method: "POST",
    discordId,
    body: { discordId }
  });
  await respond(interaction, {
    embeds: [
      result.unlinked
        ? okEmbed("Odłączono", "Konto Minecraft nie jest już powiązane z Discord.")
        : embed("Brak powiązania", "To konto Discord nie miało połączonego nicka.")
    ],
    flags: MessageFlags.Ephemeral
  });
}

export async function cmdProfile(interaction: ChatInputCommandInteraction) {
  const discordId = interaction.user.id;
  const data = await api<{
    user?: { discordName: string; role: string } | null;
    link?: { minecraftNick: string; minecraftUuid: string; linkedAt: string } | null;
    player?: {
      nick: string;
      rank?: string;
      playtimeMs?: string | number;
      kills?: number;
      online?: boolean;
    } | null;
    pendingCode?: { code: string; nick: string } | null;
  }>(`/profile/discord/${discordId}`, { discordId });

  const e = embed(`Profil — ${interaction.user.displayName}`);
  e.addFields({ name: "Discord", value: `<@${discordId}>`, inline: true });
  if (data.user) e.addFields({ name: "Rola panelu", value: data.user.role, inline: true });
  if (data.link) {
    e.addFields(
      { name: "Minecraft", value: data.link.minecraftNick, inline: true },
      { name: "UUID", value: `\`${data.link.minecraftUuid}\``, inline: false }
    );
  } else {
    e.addFields({ name: "Minecraft", value: "Brak powiązania — użyj `/link`", inline: true });
  }
  if (data.player) {
    e.addFields(
      { name: "Ranga MC", value: data.player.rank || "GRACZ", inline: true },
      { name: "Online", value: data.player.online ? "Tak" : "Nie", inline: true },
      { name: "Kille", value: String(data.player.kills ?? 0), inline: true }
    );
  }
  if (data.pendingCode) {
    e.addFields({ name: "Oczekujący kod", value: `\`${data.pendingCode.code}\` (${data.pendingCode.nick})` });
  }
  await respond(interaction, { embeds: [e], flags: MessageFlags.Ephemeral });
}

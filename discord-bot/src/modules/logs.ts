import { AuditLogEvent, type Client, type TextChannel } from "discord.js";
import { COLOR, embed } from "../lib/embeds.js";
import { getDiscordSettings } from "../lib/settings.js";

async function logChannel(client: Client, guildId?: string | null) {
  if (!guildId) return null;
  const settings = await getDiscordSettings();
  if (!settings.logsChannelId) return null;
  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) return null;
  const channel = await guild.channels.fetch(settings.logsChannelId).catch(() => null);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) return null;
  return channel as TextChannel;
}

export function registerLogs(client: Client) {
  client.on("messageDelete", async (message) => {
    if (!message.guild || message.author?.bot) return;
    const channel = await logChannel(client, message.guild.id);
    if (!channel) return;
    await channel.send({
      embeds: [
        embed("Usunięta wiadomość", message.content?.slice(0, 1900) || "*treść niedostępna (brak cache)*", COLOR.warn)
          .addFields(
            { name: "Autor", value: message.author ? `${message.author.tag}` : "nieznany", inline: true },
            { name: "Kanał", value: `${message.channel}`, inline: true }
          )
      ]
    });
  });

  client.on("messageUpdate", async (before, after) => {
    if (!after.guild || after.author?.bot) return;
    if (before.content === after.content) return;
    const channel = await logChannel(client, after.guild.id);
    if (!channel) return;
    await channel.send({
      embeds: [
        embed("Edycja wiadomości", undefined, COLOR.info)
          .addFields(
            { name: "Autor", value: after.author?.tag || "—", inline: true },
            { name: "Kanał", value: `${after.channel}`, inline: true },
            { name: "Przed", value: (before.content || "—").slice(0, 1000) },
            { name: "Po", value: (after.content || "—").slice(0, 1000) }
          )
      ]
    });
  });

  client.on("guildBanAdd", async (ban) => {
    const channel = await logChannel(client, ban.guild.id);
    if (!channel) return;
    let reason = ban.reason || "—";
    try {
      const logs = await ban.guild.fetchAuditLogs({ type: AuditLogEvent.MemberBanAdd, limit: 1 });
      const entry = logs.entries.first();
      if (entry?.targetId === ban.user.id) reason = entry.reason || reason;
    } catch {
      /* brak uprawnienia */
    }
    await channel.send({
      embeds: [embed("Ban", `${ban.user.tag} (${ban.user.id})\nPowód: ${reason}`, COLOR.err)]
    });
  });

  client.on("guildBanRemove", async (ban) => {
    const channel = await logChannel(client, ban.guild.id);
    if (!channel) return;
    await channel.send({
      embeds: [embed("Unban", `${ban.user.tag} (${ban.user.id})`, COLOR.ok)]
    });
  });

  client.on("guildMemberAdd", async (member) => {
    const channel = await logChannel(client, member.guild.id);
    if (!channel) return;
    await channel.send({
      embeds: [
        embed("Dołączenie", `${member.user.tag} (${member.id})`, COLOR.ok).addFields({
          name: "Konto od",
          value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`,
          inline: true
        })
      ]
    });
  });

  client.on("guildMemberRemove", async (member) => {
    const channel = await logChannel(client, member.guild.id);
    if (!channel) return;
    await channel.send({
      embeds: [embed("Opuszczenie", `${member.user.tag} (${member.id})`, COLOR.warn)]
    });
  });
}

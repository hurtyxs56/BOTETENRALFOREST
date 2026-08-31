import { Events, type Client, type GuildMember, type PartialGuildMember, type TextChannel } from "discord.js";
import { COLOR, embed } from "../lib/embeds.js";
import { getDiscordSettings } from "../lib/settings.js";

function fill(template: string, member: GuildMember | PartialGuildMember) {
  const user = member.user;
  return template
    .replaceAll("{user}", user ? `${user}` : "ktoś")
    .replaceAll("{tag}", user?.tag || "nieznany")
    .replaceAll("{name}", user?.displayName || user?.username || "gracz")
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{count}", String(member.guild.memberCount))
    .replaceAll("{ip}", "");
}

export function registerWelcome(client: Client) {
  client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
    try {
      if (member.user.bot) return;
      const settings = await getDiscordSettings(member.guild.id);
      if (settings.welcomeEnabled === false) return;
      const channelId = settings.welcomeChannelId;
      if (!channelId) return;
      const channel = await member.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

      const created = Math.floor(member.user.createdTimestamp / 1000);
      const text = fill(
        settings.welcomeMessage || "Witaj {user} — jesteś **{count}.** osobą w **{server}**.",
        member
      );

      const card = embed("Witaj na serwerze")
        .setColor(COLOR.gold)
        .setDescription(text)
        .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: "Gracz", value: `${member}`, inline: true },
          { name: "Jesteś", value: `**#${member.guild.memberCount}** na serwerze`, inline: true },
          { name: "Konto Discord", value: `<t:${created}:R>`, inline: true },
          {
            name: "Na start",
            value: "Regulamin Easy HC → weryfikacja → `/klucz` → świat. Jedno życie.",
            inline: false
          }
        );

      await (channel as TextChannel).send({ content: `${member}`, embeds: [card] });
    } catch (error) {
      console.error("[welcome]", error instanceof Error ? error.message : error);
    }
  });

  client.on(Events.GuildMemberRemove, async (member: GuildMember | PartialGuildMember) => {
    try {
      if (member.user?.bot) return;
      const settings = await getDiscordSettings(member.guild.id);
      if (settings.goodbyeEnabled === false) return;
      const channelId = settings.goodbyeChannelId || settings.welcomeChannelId;
      if (!channelId) return;
      const channel = await member.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

      const user = member.user;
      const tag = user?.tag || "Nieznany";
      const name = user?.globalName || user?.displayName || user?.username || tag;
      const avatar = user?.displayAvatarURL({ size: 256 });
      const text = fill(
        settings.goodbyeMessage || "**{name}** wyszedł z serwera. Zostało nas **{count}**.",
        member
      );

      const card = embed("Do zobaczenia")
        .setColor(COLOR.ink)
        .setDescription(text)
        .addFields(
          { name: "Gracz", value: `**${name}**\n\`${tag}\``, inline: true },
          { name: "Zostało nas", value: `**${member.guild.memberCount}**`, inline: true }
        );
      if (avatar) card.setThumbnail(avatar);

      await (channel as TextChannel).send({ embeds: [card] });
    } catch (error) {
      console.error("[goodbye]", error instanceof Error ? error.message : error);
    }
  });
}

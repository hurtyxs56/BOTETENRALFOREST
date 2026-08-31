import { MessageFlags, PermissionFlagsBits, type ChatInputCommandInteraction, type GuildMember } from "discord.js";
import { api, apiSafe } from "../lib/api.js";
import { parseDuration, formatDuration } from "../lib/duration.js";
import { embed, okEmbed, respond } from "../lib/embeds.js";
import { requireDiscordPerm } from "../lib/permissions.js";

async function auditMod(action: string, interaction: ChatInputCommandInteraction, body: Record<string, unknown>) {
  await apiSafe(`/moderation/${action}`, {
    method: "POST",
    discordId: interaction.user.id,
    body: {
      ...body,
      staffId: interaction.user.id,
      staffName: interaction.user.tag,
      source: "DISCORD"
    }
  });
}

export async function cmdBan(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.BanMembers, "Banowanie członków");
  const user = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("powod") || "Brak powodu";
  const deleteDays = interaction.options.getInteger("usun_dni") ?? 0;
  await interaction.guild!.members.ban(user.id, { reason, deleteMessageSeconds: deleteDays * 24 * 60 * 60 });
  await auditMod("ban", interaction, { targetId: user.id, targetName: user.tag, reason, deleteDays });
  await respond(interaction, { embeds: [okEmbed("Ban", `Zbanowano ${user.tag}\nPowód: ${reason}`)] });
}

export async function cmdUnban(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.BanMembers, "Banowanie członków");
  const id = interaction.options.getString("id", true).trim();
  await interaction.guild!.members.unban(id, `Unban przez ${interaction.user.tag}`);
  await auditMod("unban", interaction, { targetId: id });
  await respond(interaction, { embeds: [okEmbed("Unban", `Odbanowano \`${id}\`.`)] });
}

export async function cmdKick(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.KickMembers, "Wyrzucanie członków");
  const user = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("powod") || "Brak powodu";
  const member = await interaction.guild!.members.fetch(user.id);
  await member.kick(reason);
  await auditMod("kick", interaction, { targetId: user.id, targetName: user.tag, reason });
  await respond(interaction, { embeds: [okEmbed("Kick", `Wyrzucono ${user.tag}\nPowód: ${reason}`)] });
}

export async function cmdTimeout(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.ModerateMembers, "Moderowanie członków");
  const user = interaction.options.getUser("user", true);
  const raw = interaction.options.getString("czas", true);
  const ms = parseDuration(raw);
  if (!ms || ms < 5000 || ms > 28 * 86_400_000) {
    throw new Error("Czas timeoutu: od 5s do 28 dni (np. 10m, 2h, 1d).");
  }
  const reason = interaction.options.getString("powod") || "Timeout";
  const member = (await interaction.guild!.members.fetch(user.id)) as GuildMember;
  await member.timeout(ms, reason);
  await auditMod("timeout", interaction, { targetId: user.id, targetName: user.tag, reason, durationMs: ms });
  await respond(interaction, {
    embeds: [okEmbed("Timeout", `${user.tag} wyciszony na ${formatDuration(ms)}\nPowód: ${reason}`)]
  });
}

export async function cmdWarn(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.ModerateMembers, "Moderowanie członków");
  const user = interaction.options.getUser("user", true);
  const reason = interaction.options.getString("powod", true);
  await auditMod("warn", interaction, { targetId: user.id, targetName: user.tag, reason });
  await respond(interaction, { embeds: [okEmbed("Ostrzeżenie", `${user.tag}: ${reason}`)] });
}

export async function cmdWarnings(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.ModerateMembers, "Moderowanie członków");
  const user = interaction.options.getUser("user") || interaction.user;
  const data = await api<{
    warnings?: Array<{ reason: string; staffName?: string; createdAt?: string }>;
  }>("/moderation/warnings", { query: { userId: user.id, discordId: user.id }, discordId: interaction.user.id });
  const lines = (data.warnings || []).slice(0, 15).map((w, i) => {
    const when = w.createdAt ? ` (${new Date(w.createdAt).toLocaleString("pl-PL")})` : "";
    return `**${i + 1}.** ${w.reason}${w.staffName ? ` — ${w.staffName}` : ""}${when}`;
  });
  await respond(interaction, {
    embeds: [embed(`Ostrzeżenia — ${user.tag}`, lines.join("\n") || "Brak ostrzeżeń.")]
  });
}

export async function cmdClear(interaction: ChatInputCommandInteraction) {
  requireDiscordPerm(interaction, PermissionFlagsBits.ManageMessages, "Zarządzanie wiadomościami");
  const amount = interaction.options.getInteger("ilosc") || 10;
  if (!interaction.channel || !interaction.channel.isTextBased() || interaction.channel.isDMBased()) {
    throw new Error("Tej komendy używaj na kanale tekstowym.");
  }
  const channel = interaction.channel;
  if (!("bulkDelete" in channel)) throw new Error("Nie można czyścić tego kanału.");
  const deleted = await channel.bulkDelete(amount, true);
  await auditMod("clear", interaction, { channelId: channel.id, count: deleted.size });
  await respond(interaction, {
    embeds: [okEmbed("Czyszczenie", `Usunięto **${deleted.size}** wiadomości.`)],
    flags: MessageFlags.Ephemeral
  });
}

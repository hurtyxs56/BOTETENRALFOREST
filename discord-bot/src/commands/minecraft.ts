import { MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import { api } from "../lib/api.js";
import { parseDuration } from "../lib/duration.js";
import { okEmbed, respond } from "../lib/embeds.js";
import { requireStaff } from "../lib/permissions.js";

export async function cmdMc(interaction: ChatInputCommandInteraction) {
  requireStaff(interaction);
  if (!interaction.deferred && !interaction.replied) await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const sub = interaction.options.getSubcommand();
  const nick = interaction.options.getString("nick", true).trim();
  const reason = interaction.options.getString("powod") || "Brak powodu";
  const discordId = interaction.user.id;
  const staff = { staffId: discordId, staffName: interaction.user.tag, source: "DISCORD" };

  if (sub === "ban") {
    await api("/minecraft/ban", { method: "POST", discordId, body: { nick, reason, ...staff } });
    await respond(interaction, { embeds: [okEmbed("MC Ban", `Zbanowano **${nick}**\nPowód: ${reason}`)] });
    return;
  }
  if (sub === "kick") {
    await api("/minecraft/kick", { method: "POST", discordId, body: { nick, reason, ...staff } });
    await respond(interaction, { embeds: [okEmbed("MC Kick", `Wyrzucono **${nick}**\nPowód: ${reason}`)] });
    return;
  }
  if (sub === "mute") {
    const raw = interaction.options.getString("czas");
    const durationMs = raw ? parseDuration(raw) : null;
    await api("/minecraft/mute", {
      method: "POST",
      discordId,
      body: { nick, reason, durationMs, ...staff }
    });
    await respond(interaction, { embeds: [okEmbed("MC Mute", `Wyciszono **${nick}**\nPowód: ${reason}`)] });
    return;
  }
  if (sub === "unban") {
    await api("/minecraft/unban", { method: "POST", discordId, body: { nick, ...staff } });
    await respond(interaction, { embeds: [okEmbed("MC Unban", `Odbanowano **${nick}**`)] });
    return;
  }
  if (sub === "whitelist") {
    const action = interaction.options.getString("akcja", true);
    await api("/minecraft/whitelist", { method: "POST", discordId, body: { nick, action, ...staff } });
    await respond(interaction, {
      embeds: [okEmbed("Whitelist", action === "add" ? `Dodano **${nick}**` : `Usunięto **${nick}**`)]
    });
  }
}

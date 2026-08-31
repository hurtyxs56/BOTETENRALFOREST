import { MessageFlags, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import { bootstrapGuild, formatBootstrapSummary } from "../lib/bootstrap.js";
import { okEmbed, respond } from "../lib/embeds.js";

export async function cmdSetup(interaction: ChatInputCommandInteraction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    throw new Error("Tylko administrator może uruchomić /setup.");
  }
  if (!interaction.guild) throw new Error("Tylko na serwerze.");
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const result = await bootstrapGuild(interaction.guild, { wipe: false });
  const summary = formatBootstrapSummary(interaction.guild, result);
  const payload = { embeds: [okEmbed("Konfiguracja serwera", summary)] };
  try {
    await respond(interaction, payload);
  } catch (error) {
    console.warn("[setup] odpowiedź:", error instanceof Error ? error.message : error);
  }
  const logCh = interaction.guild.channels.cache.get(result.channels.logs);
  if (logCh && "send" in logCh && typeof logCh.send === "function") {
    await logCh.send(payload).catch(() => undefined);
  }
  await interaction.user.send(payload).catch(() => undefined);
}

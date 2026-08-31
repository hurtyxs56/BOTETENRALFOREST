import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type TextChannel
} from "discord.js";
import { api, apiSafe } from "../lib/api.js";
import { parseDuration, formatDuration } from "../lib/duration.js";
import { COLOR, embed, okEmbed, respond } from "../lib/embeds.js";
import { cacheGet, cacheSet } from "../lib/redis.js";
import { requireStaff } from "../lib/permissions.js";
import { getDiscordSettings } from "../lib/settings.js";
import type { GiveawayRow } from "../types.js";

export function giveawayEnterId(id: string) {
  return `gw:enter:${id}`;
}

export async function cmdGiveaway(interaction: ChatInputCommandInteraction) {
  requireStaff(interaction);
  if (interaction.options.getSubcommand() !== "start") return;
  if (!interaction.guild) throw new Error("Tylko na serwerze.");
  const prize = interaction.options.getString("nagroda", true);
  const raw = interaction.options.getString("czas", true);
  const ms = parseDuration(raw);
  if (!ms || ms < 30_000) throw new Error("Czas giveawayu: minimum 30s (np. 15m, 1h, 1d).");
  const winnersCount = interaction.options.getInteger("zwyciezcy") || 1;
  const settings = await getDiscordSettings();
  const channel = (interaction.channel as TextChannel) || null;
  const targetId = settings.giveawaysChannelId || channel?.id;
  const target = targetId ? await interaction.guild.channels.fetch(targetId) : channel;
  if (!target || !target.isTextBased() || target.isDMBased()) throw new Error("Brak kanału giveaway.");

  const endsAt = new Date(Date.now() + ms).toISOString();
  const created = await api<{ giveaway: GiveawayRow }>("/giveaways", {
    method: "POST",
    discordId: interaction.user.id,
    body: {
      prize,
      winnersCount,
      endsAt,
      channelId: target.id,
      createdBy: interaction.user.id
    }
  });
  const id = created.giveaway.id;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(giveawayEnterId(id)).setLabel("Dołącz").setStyle(ButtonStyle.Primary)
  );
  const message = await (target as TextChannel).send({
    embeds: [
      embed("🎁 Giveaway", `**Nagroda:** ${prize}\n**Zwycięzcy:** ${winnersCount}\n**Koniec:** <t:${Math.floor((Date.now() + ms) / 1000)}:R>`)
        .setFooter({ text: `ID: ${id}` })
    ],
    components: [row]
  });
  await apiSafe(`/giveaways/${id}`, {
    method: "PATCH",
    discordId: interaction.user.id,
    body: { messageId: message.id, channelId: target.id }
  });
  await respond(interaction, {
    embeds: [okEmbed("Giveaway wystartował", `Opublikowano na ${target} (${formatDuration(ms)}).`)],
    flags: MessageFlags.Ephemeral
  });
}

export async function handleGiveawayButton(interaction: ButtonInteraction) {
  if (!interaction.customId.startsWith("gw:enter:")) return;
  const id = interaction.customId.slice("gw:enter:".length);
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await api(`/giveaways/${id}/enter`, {
      method: "POST",
      discordId: interaction.user.id,
      body: { discordId: interaction.user.id, userId: interaction.user.id }
    });
    await interaction.editReply({ embeds: [okEmbed("Dołączono", "Twoje zgłoszenie zostało zapisane.")] });
  } catch (error) {
    await interaction.editReply({
      content: error instanceof Error ? error.message : "Nie udało się dołączyć."
    });
  }
}

async function announceEnded(client: Client, gw: GiveawayRow) {
  const key = `ef:gw:announced:${gw.id}`;
  if (await cacheGet(key)) return;
  await cacheSet(key, "1", 60 * 60 * 24 * 14);
  if (!gw.channelId) return;
  const channel = await client.channels.fetch(gw.channelId).catch(() => null);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) return;
  const mentions = (gw.winners || []).map((id) => `<@${id}>`).join(", ") || "brak zwycięzców";
  await channel.send({
    embeds: [
      embed("Giveaway zakończony", `**Nagroda:** ${gw.prize}\n**Zwycięzcy:** ${mentions}`, COLOR.ok)
    ]
  });
}

export function registerGiveaways(client: Client) {
  const timer = setInterval(() => {
    void (async () => {
      const data = await apiSafe<{ giveaways?: GiveawayRow[] }>("/giveaways");
      const list = data?.giveaways || [];
      for (const gw of list) {
        if (gw.status === "ENDED") await announceEnded(client, gw);
      }
    })().catch(() => undefined);
  }, 20_000);
  return () => clearInterval(timer);
}

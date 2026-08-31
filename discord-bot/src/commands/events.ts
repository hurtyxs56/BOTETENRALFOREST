import { MessageFlags, type ChatInputCommandInteraction, type TextChannel } from "discord.js";
import { api } from "../lib/api.js";
import { embed, okEmbed, respond } from "../lib/embeds.js";
import { requireStaff } from "../lib/permissions.js";
import { getDiscordSettings } from "../lib/settings.js";

export async function cmdEvent(interaction: ChatInputCommandInteraction) {
  requireStaff(interaction);
  if (interaction.options.getSubcommand() !== "create") return;
  const title = interaction.options.getString("tytul", true);
  const description = interaction.options.getString("opis", true);
  const startRaw = interaction.options.getString("start", true);
  const startsAt = new Date(startRaw);
  if (Number.isNaN(startsAt.getTime())) throw new Error("Nieprawidłowa data. Przykład: 2026-09-01 18:00");
  const reward = interaction.options.getString("nagroda") || "—";
  const location = interaction.options.getString("miejsce") || "—";

  const created = await api<{ event?: { id: string } }>("/events", {
    method: "POST",
    discordId: interaction.user.id,
    body: {
      title,
      description,
      startsAt: startsAt.toISOString(),
      reward,
      location,
      createdBy: interaction.user.id,
      published: true
    }
  });

  const settings = await getDiscordSettings();
  const channelId = settings.eventsChannelId || interaction.channelId;
  const channel = channelId ? await interaction.guild?.channels.fetch(channelId) : null;
  if (channel && channel.isTextBased() && !channel.isDMBased()) {
    await (channel as TextChannel).send({
      embeds: [
        embed("📅 Nowe wydarzenie", description)
          .addFields(
            { name: "Tytuł", value: title, inline: true },
            { name: "Start", value: `<t:${Math.floor(startsAt.getTime() / 1000)}:F>`, inline: true },
            { name: "Nagroda", value: reward, inline: true },
            { name: "Miejsce", value: location, inline: true }
          )
          .setFooter({ text: created.event?.id ? `ID: ${created.event.id}` : "Eternal Forest" })
      ]
    });
  }

  await respond(interaction, { embeds: [okEmbed("Wydarzenie", `Utworzono **${title}**.`)], flags: MessageFlags.Ephemeral });
}

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ModalBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Guild,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  type TextChannel
} from "discord.js";
import { config } from "../config.js";
import { apiSafe } from "../lib/api.js";
import { embed, okEmbed, respond } from "../lib/embeds.js";
import { readGuildStore } from "../lib/local-store.js";
import { isStaffMember } from "../lib/permissions.js";

export const TICKET_CREATE_ID = "ticket:create";
export const TICKET_CLOSE_ID = "ticket:close";
export const TICKET_SELECT_ID = "ticket:topic";
export const TICKET_MODAL_PREFIX = "ticket:modal:";

export const TICKET_TOPICS = [
  { key: "ogolne", label: "Ogólne / pomoc HC" },
  { key: "smierc", label: "Śmierć / sezon (bug?)" },
  { key: "pvp", label: "PvP / combat-log" },
  { key: "cheat", label: "Cheaty / totem / X-Ray" },
  { key: "bug", label: "Bug świata HC" },
  { key: "odwolanie", label: "Odwołanie od kary" },
  { key: "sklep", label: "Sklep / płatność" },
  { key: "skarga", label: "Skarga na ekipę" },
  { key: "inne", label: "Inne" }
] as const;

type TopicKey = (typeof TICKET_TOPICS)[number]["key"];

function topicByKey(key: string) {
  return TICKET_TOPICS.find((row) => row.key === key) || TICKET_TOPICS[0];
}

function topicSelectRow() {
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(TICKET_SELECT_ID)
      .setPlaceholder("Wybierz temat")
      .addOptions(
        TICKET_TOPICS.map((row) =>
          new StringSelectMenuOptionBuilder().setLabel(row.label).setValue(row.key)
        )
      )
  );
}

export function ticketPanelPayload(guildId?: string) {
  const settings = readGuildStore(guildId).discord;
  const title = settings.ticketPanelTitle || "Ticket Easy HC";
  const description =
    settings.ticketPanelDescription ||
    [
      "Zgłoszenia pod **Easy Hardcore** (jedno życie, trudność Easy).",
      "",
      "1. **Wybierz temat** poniżej.",
      "2. Otworzy się okno — opisz sprawę.",
      "3. Podaj **nick w Minecraft**.",
      "",
      "**Umarłeś?** Ticket tylko gdy to **bug serwera**, nie zwykła śmierć.",
      "Najpierw kanał **pomoc**. Jeden temat = jeden ticket."
    ].join("\n");
  const color = settings.ticketButtonColor || "success";
  const style =
    color === "danger"
      ? ButtonStyle.Danger
      : color === "primary"
        ? ButtonStyle.Primary
        : color === "secondary"
          ? ButtonStyle.Secondary
          : ButtonStyle.Success;
  const select = topicSelectRow();
  if (settings.ticketButtonText) {
    select.components[0]?.setPlaceholder(settings.ticketButtonText);
  }
  const button = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(TICKET_CREATE_ID)
      .setLabel(settings.ticketButtonText || "Otwórz ticket")
      .setStyle(style)
  );
  return {
    embeds: [embed(title).setDescription(description)],
    components: [button, select]
  };
}

function overwrites(guild: Guild, userId: string) {
  const settings = readGuildStore(guild.id).discord;
  const staffIds = [
    ...new Set([...(settings.staffRoleIds || []), ...config.staffRoleIds, settings.ticketStaffRoleId || ""])
  ].filter(Boolean);
  const staff = staffIds.map((id) => ({
    id,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.AttachFiles,
      PermissionFlagsBits.ManageMessages
    ]
  }));
  return [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: userId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles
      ]
    },
    {
      id: guild.client.user!.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ReadMessageHistory
      ]
    },
    ...staff
  ];
}

function findTicketsCategoryId(guild: Guild, saved?: string) {
  if (saved && guild.channels.cache.get(saved)?.type === ChannelType.GuildCategory) return saved;
  const found = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && /ticket/i.test(c.name));
  return found?.id;
}

function existingTicket(guild: Guild, userId: string, parent?: string) {
  return guild.channels.cache.find((c) => {
    if (!c.isTextBased() || c.isDMBased() || c.type !== ChannelType.GuildText) return false;
    if (parent && c.parentId !== parent) return false;
    const topic = (c as TextChannel).topic || "";
    const name = c.name || "";
    return topic.includes(`author:${userId}`) || (name.startsWith("t-") && name.endsWith(userId.slice(-4)));
  }) as TextChannel | undefined;
}

export async function createTicketChannel(
  guild: Guild,
  userId: string,
  input: { topicKey: TopicKey | string; problem: string; nick: string }
) {
  const settings = readGuildStore(guild.id).discord;
  const parent = findTicketsCategoryId(guild, settings.ticketsCategoryId);
  if (!parent) throw new Error("Brak kategorii ticketów. Uruchom `/setup`.");

  const open = existingTicket(guild, userId, parent);
  if (open) return open;

  const topic = topicByKey(input.topicKey);
  const nick = input.nick.replace(/[^\w]/g, "").slice(0, 16) || "gracz";
  const channel = (await guild.channels.create({
    name: `t-${topic.key}-${userId.slice(-4)}`.toLowerCase(),
    type: ChannelType.GuildText,
    parent,
    topic: `ticket-author:${userId}|nick:${nick}|temat:${topic.key}`,
    permissionOverwrites: overwrites(guild, userId)
  })) as TextChannel;

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(TICKET_CLOSE_ID).setLabel("Zamknij ticket").setStyle(ButtonStyle.Danger)
  );
  void channel.send({
    content: `<@${userId}>`,
    embeds: [
      embed(topic.label)
        .setDescription(input.problem.slice(0, 3900))
        .addFields(
          { name: "Autor", value: `<@${userId}>`, inline: true },
          { name: "Nick Minecraft", value: nick, inline: true },
          { name: "Temat", value: topic.label, inline: true }
        )
    ],
    components: [row]
  });

  void apiSafe("/tickets", {
    method: "POST",
    discordId: userId,
    body: {
      title: topic.label,
      category: topic.key,
      discordChannelId: channel.id,
      discordId: userId,
      nick,
      body: input.problem
    }
  });
  return channel;
}

export async function closeTicketChannel(channel: TextChannel, closerId: string) {
  const topic = channel.topic || "";
  const match = topic.match(/EF-TICKET:([a-zA-Z0-9-]+)/);
  if (match) {
    void apiSafe(`/tickets/${match[1]}/close`, {
      method: "POST",
      discordId: closerId,
      body: { discordId: closerId }
    });
  }
  await channel.send({ embeds: [okEmbed("Ticket zamknięty", "Kanał zostanie usunięty za kilka sekund.")] });
  setTimeout(() => {
    void channel.delete("Ticket zamknięty").catch(() => undefined);
  }, 4000);
}

function showTicketSelect(interaction: ChatInputCommandInteraction | ButtonInteraction) {
  return interaction.reply({
    flags: MessageFlags.Ephemeral,
    content: "**Wybierz temat** zgłoszenia Easy HC:",
    components: [topicSelectRow()]
  });
}

export async function cmdTicket(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  if (sub === "create") {
    if (!interaction.guild) throw new Error("Tylko na serwerze.");
    const settings = readGuildStore(interaction.guild.id).discord;
    if (settings.ticketsEnabled === false) throw new Error("System ticketów jest wyłączony.");
    await showTicketSelect(interaction);
    return;
  }
  if (sub === "close") {
    if (!interaction.channel || !interaction.channel.isTextBased() || interaction.channel.isDMBased()) {
      throw new Error("Użyj tej komendy na kanale ticketu.");
    }
    const channel = interaction.channel as TextChannel;
    const topic = channel.topic || "";
    const isTicket = topic.includes("ticket") || channel.name.startsWith("ticket-") || channel.name.startsWith("t-");
    if (!isTicket) throw new Error("Ten kanał nie wygląda na ticket.");
    const author = topic.match(/author:(\d+)/)?.[1];
    const member = interaction.member && "permissions" in interaction.member ? interaction.member : null;
    if (author !== interaction.user.id && member && !isStaffMember(member as never)) {
      throw new Error("Tylko autor ticketu lub administracja może go zamknąć.");
    }
    await closeTicketChannel(channel, interaction.user.id);
    await respond(interaction, { embeds: [okEmbed("Zamykanie", "Ticket zostanie zamknięty.")], flags: MessageFlags.Ephemeral });
  }
}

function problemModal(topicKey: string) {
  const topic = topicByKey(topicKey);
  const modal = new ModalBuilder().setCustomId(`${TICKET_MODAL_PREFIX}${topic.key}`).setTitle("Ticket Easy HC");
  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId("problem")
        .setLabel("Opis (śmierć / PvP / bug / inna sprawa)")
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder("Fakty, nicki, czas, czy to bug hosta czy zwykła śmierć HC")
        .setRequired(true)
        .setMinLength(8)
        .setMaxLength(1000)
    ),
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId("nick")
        .setLabel("Nick w Minecraft")
        .setStyle(TextInputStyle.Short)
        .setPlaceholder("Twój nick na serwerze")
        .setRequired(true)
        .setMinLength(3)
        .setMaxLength(16)
    )
  );
  return modal;
}

export async function handleTicketSelect(interaction: StringSelectMenuInteraction) {
  if (interaction.customId !== TICKET_SELECT_ID) return;
  const key = interaction.values[0] || "ogolne";
  await interaction.showModal(problemModal(key));
}

export async function handleTicketButton(interaction: ButtonInteraction) {
  if (interaction.customId === TICKET_CREATE_ID) {
    if (interaction.guild) {
      const settings = readGuildStore(interaction.guild.id).discord;
      if (settings.ticketsEnabled === false) {
        await interaction.reply({ content: "System ticketów jest wyłączony.", flags: MessageFlags.Ephemeral });
        return;
      }
    }
    await showTicketSelect(interaction);
    return;
  }
  if (interaction.customId === TICKET_CLOSE_ID) {
    if (!interaction.channel || !interaction.channel.isTextBased() || interaction.channel.isDMBased()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await closeTicketChannel(interaction.channel as TextChannel, interaction.user.id);
    await interaction.editReply({ embeds: [okEmbed("Zamykanie", "Ticket zostanie zamknięty.")] });
  }
}

export async function handleTicketModal(interaction: ModalSubmitInteraction) {
  if (!interaction.customId.startsWith(TICKET_MODAL_PREFIX) && interaction.customId !== "ticket:modal") return;
  if (!interaction.guild) return;
  if (readGuildStore(interaction.guild.id).discord.ticketsEnabled === false) {
    await interaction.reply({ content: "System ticketów jest wyłączony.", flags: MessageFlags.Ephemeral });
    return;
  }
  const topicKey = interaction.customId.startsWith(TICKET_MODAL_PREFIX)
    ? interaction.customId.slice(TICKET_MODAL_PREFIX.length)
    : "ogolne";
  const problem =
    interaction.fields.getTextInputValue("problem") ||
    interaction.fields.getTextInputValue("title") ||
    "Brak opisu";
  let nick = "gracz";
  try {
    nick = interaction.fields.getTextInputValue("nick") || "gracz";
  } catch {
    nick = "gracz";
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const channel = await createTicketChannel(interaction.guild, interaction.user.id, {
    topicKey,
    problem,
    nick
  });
  await interaction.editReply({ embeds: [okEmbed("Ticket utworzony", `Przejdź do ${channel}`)] });
}

export function registerTickets(_client: Client) {
  /* przyciski i select obsługuje centralny interactionCreate */
}

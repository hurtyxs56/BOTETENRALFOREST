import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type Client,
  type Guild,
  type GuildMember,
  type ModalSubmitInteraction,
  type TextChannel
} from "discord.js";
import { randomBytes } from "node:crypto";
import { config } from "../config.js";
import {
  decideApplication,
  listApplications,
  pendingApplication,
  upsertApplication,
  type RecruitmentApplication
} from "../lib/community-store.js";
import { COLOR, embed, okEmbed } from "../lib/embeds.js";
import { isStaffMember } from "../lib/permissions.js";
import { getDiscordSettings } from "../lib/settings.js";

export const RECRUIT_BUTTON_ID = "recruit:open";
export const RECRUIT_MODAL_ID = "recruit:apply";

export const RECRUIT_REQUIREMENTS = [
  "Masz **15+** lat.",
  "Mikrofon, spokojny głos, nie wrzeszczysz na VC.",
  "Znasz **regulamin Easy HC** (jedno życie, bez cheatów, bez combat-logu).",
  "Jesteś aktywny kilka razy w tygodniu — nie znikasz na miesiąc.",
  "Brak banów i poważnych kar z ostatnich **30 dni**.",
  "Konto Minecraft powiązane (`/klucz`). Grasz na Easy HC, nie tylko siedzisz na DC.",
  "Kultura. Zero ego „bo ja admin”.",
  "Startujesz od **Helpera** — Moderator to kolejny krok, nie dzień pierwszy."
];

function newId() {
  return randomBytes(4).toString("hex");
}

async function staffOverwrites(guild: Guild, extraUserId?: string) {
  const settings = await getDiscordSettings(guild.id);
  const staffIds = [...new Set([...(settings.staffRoleIds || []), ...config.staffRoleIds])].filter(Boolean);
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
  const rows = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: guild.client.user!.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages
      ]
    },
    ...staff
  ];
  if (extraUserId) {
    rows.splice(1, 0, {
      id: extraUserId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles
      ]
    });
  }
  return rows;
}

export function recruitmentPanel() {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(RECRUIT_BUTTON_ID).setLabel("Rekrutacja").setStyle(ButtonStyle.Primary)
  );
  return {
    embeds: [
      embed("Rekrutacja do ekipy")
        .setColor(COLOR.gold)
        .setDescription(
          [
            "Szukamy ludzi, którzy ogarniają **Easy HC**: czat, głosowe i świat bez cyrku.",
            "Jedno życie, bez cheatów, bez combat-logu. Najpierw lista — potem przycisk **Rekrutacja**."
          ].join("\n")
        )
        .addFields({
          name: "Wymagania",
          value: RECRUIT_REQUIREMENTS.map((line, i) => `**${i + 1}.** ${line}`).join("\n"),
          inline: false
        })
        .addFields({
          name: "Co potem",
          value: "Formularz (nick MC, wiek, ranga, doświadczenie, dlaczego Ty) → kanał z Twoim podaniem → decyzja administracji na Discordzie **i na stronie** `/rekrutacja`.",
          inline: false
        })
    ],
    components: [row]
  };
}

function applicationEmbed(app: RecruitmentApplication) {
  const status =
    app.status === "accepted" ? "Przyjęte" : app.status === "rejected" ? "Odrzucone" : "Oczekuje";
  return embed(`Podanie — ${app.userTag}`)
    .setColor(app.status === "accepted" ? COLOR.ok : app.status === "rejected" ? COLOR.err : COLOR.gold)
    .setDescription(`Status: **${status}**`)
    .addFields(
      { name: "Discord", value: `<@${app.userId}>`, inline: true },
      { name: "Nick MC", value: app.answers.nick || "—", inline: true },
      { name: "Wiek", value: app.answers.age || "—", inline: true },
      { name: "Ranga", value: app.answers.rank || "—", inline: true },
      { name: "Doświadczenie", value: app.answers.experience.slice(0, 1000) || "—", inline: false },
      { name: "Dlaczego Ty", value: app.answers.why.slice(0, 1000) || "—", inline: false }
    );
}

function decisionRow(id: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`recruit:ok:${id}`).setLabel("Przyjmij").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`recruit:no:${id}`).setLabel("Odrzuć").setStyle(ButtonStyle.Danger)
  );
}

export async function handleRecruitButton(interaction: ButtonInteraction) {
  if (interaction.customId === RECRUIT_BUTTON_ID) {
    if (!interaction.guild || !interaction.member) {
      await interaction.reply({ content: "Tylko na serwerze.", flags: MessageFlags.Ephemeral });
      return;
    }
    const settings = await getDiscordSettings(interaction.guild.id);
    const member = interaction.member as GuildMember;
    const verifiedId = settings.verifiedRoleId || settings.playerRoleId;
    if (verifiedId && !member.roles.cache.has(verifiedId) && !isStaffMember(member)) {
      await interaction.reply({
        content: "Najpierw weryfikacja (cyfra + cyfra) i ranga Gracz.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    const existing = pendingApplication(member.id, interaction.guild.id);
    if (existing?.channelId) {
      await interaction.reply({
        content: `Masz już otwarte podanie: <#${existing.channelId}>`,
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    const modal = new ModalBuilder().setCustomId(RECRUIT_MODAL_ID).setTitle("Podanie rekrutacyjne");
    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("nick")
          .setLabel("Jaki masz nick w Minecraft?")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(16)
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("age")
          .setLabel("Ile masz lat?")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(3)
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("rank")
          .setLabel("Na jaką rangę? (Helper / Moderator)")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(24)
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("experience")
          .setLabel("Doświadczenie (inne serwery, ile grasz)")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(800)
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("why")
          .setLabel("Dlaczego Ty? Co wniesiesz do ekipy?")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(800)
      )
    );
    await interaction.showModal(modal);
    return;
  }

  const decide = interaction.customId.match(/^recruit:(ok|no):([a-f0-9]+)$/);
  if (!decide) return;
  const member = interaction.member as GuildMember;
  if (!isStaffMember(member)) {
    await interaction.reply({ content: "Tylko administracja potwierdza podania.", flags: MessageFlags.Ephemeral });
    return;
  }
  const status = decide[1] === "ok" ? "accepted" : "rejected";
  const app = decideApplication(
    decide[2],
    status,
    { id: interaction.user.id, name: interaction.user.tag },
    true
  );
  if (!app) {
    await interaction.reply({ content: "Nie znaleziono podania.", flags: MessageFlags.Ephemeral });
    return;
  }
  await applyDecisionOnDiscord(interaction.client, app);
  await interaction.reply({
    embeds: [okEmbed(status === "accepted" ? "Przyjęte" : "Odrzucone", `Podanie <@${app.userId}> zaktualizowane.`)],
    flags: MessageFlags.Ephemeral
  });
  if (interaction.message.editable) {
    await interaction.message.edit({ embeds: [applicationEmbed(app)], components: [] }).catch(() => undefined);
  }
}

export async function handleRecruitModal(interaction: ModalSubmitInteraction) {
  if (interaction.customId !== RECRUIT_MODAL_ID) return;
  if (!interaction.guild) {
    await interaction.reply({ content: "Tylko na serwerze.", flags: MessageFlags.Ephemeral });
    return;
  }
  const settings = await getDiscordSettings(interaction.guild.id);
  const parent = settings.recruitmentCategoryId;
  const staffChannelId = settings.recruitmentStaffChannelId;
  if (!parent || !staffChannelId) {
    await interaction.reply({ content: "Brak kanałów rekrutacji. `/setup`.", flags: MessageFlags.Ephemeral });
    return;
  }
  const existing = pendingApplication(interaction.user.id, interaction.guild.id);
  if (existing?.channelId) {
    await interaction.reply({ content: `Masz już podanie: <#${existing.channelId}>`, flags: MessageFlags.Ephemeral });
    return;
  }

  const app: RecruitmentApplication = {
    id: newId(),
    guildId: interaction.guild.id,
    userId: interaction.user.id,
    userTag: interaction.user.tag,
    createdAt: new Date().toISOString(),
    status: "pending",
    answers: {
      nick: interaction.fields.getTextInputValue("nick").trim(),
      age: interaction.fields.getTextInputValue("age").trim(),
      rank: interaction.fields.getTextInputValue("rank").trim(),
      experience: interaction.fields.getTextInputValue("experience").trim(),
      why: interaction.fields.getTextInputValue("why").trim()
    },
    discordSynced: true
  };

  const channel = (await interaction.guild.channels.create({
    name: `rekrutacja-${interaction.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 90),
    type: ChannelType.GuildText,
    parent,
    topic: `recruit:${app.id}|author:${interaction.user.id}`,
    permissionOverwrites: await staffOverwrites(interaction.guild, interaction.user.id)
  })) as TextChannel;
  app.channelId = channel.id;

  await channel.send({
    content: `<@${interaction.user.id}>`,
    embeds: [
      applicationEmbed(app).setDescription(
        "Tu rozmawiasz z administracją o podaniu. Czekaj na decyzję — potwierdzą tu albo na stronie."
      )
    ]
  });

  const staffCh = interaction.guild.channels.cache.get(staffChannelId);
  if (staffCh && staffCh.isTextBased()) {
    const posted = await staffCh.send({
      embeds: [applicationEmbed(app)],
      components: [decisionRow(app.id)]
    });
    app.staffMessageId = posted.id;
  }

  upsertApplication(app);
  await interaction.reply({
    embeds: [
      okEmbed(
        "Podanie wysłane",
        `Kanał: ${channel}\nEkipa zobaczy podanie na kanale decyzji i potwierdzi tam albo w panelu administracji.`
      )
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function applyDecisionOnDiscord(client: Client, app: RecruitmentApplication) {
  const guild = client.guilds.cache.get(app.guildId);
  if (!guild) return;
  const label = app.status === "accepted" ? "Podanie **przyjęte**." : "Podanie **odrzucone**.";
  const who = app.decidedBy ? `<@${app.decidedBy}>` : "administracja";
  if (app.channelId) {
    const ch = guild.channels.cache.get(app.channelId);
    if (ch && ch.isTextBased()) {
      await ch
        .send({
          content: `<@${app.userId}>`,
          embeds: [embed("Decyzja rekrutacji", `${label}\nPotwierdził: ${who}.`)]
        })
        .catch(() => undefined);
    }
  }
  const settings = await getDiscordSettings(guild.id);
  if (app.staffMessageId && settings.recruitmentStaffChannelId) {
    const staffCh = guild.channels.cache.get(settings.recruitmentStaffChannelId);
    if (staffCh && staffCh.isTextBased()) {
      const msg = await staffCh.messages.fetch(app.staffMessageId).catch(() => null);
      if (msg) await msg.edit({ embeds: [applicationEmbed(app)], components: [] }).catch(() => undefined);
    }
  }
}

export function registerRecruitmentSync(client: Client) {
  const tick = async () => {
    for (const app of listApplications()) {
      if (app.discordSynced) continue;
      if (app.status === "pending") continue;
      await applyDecisionOnDiscord(client, app);
      app.discordSynced = true;
      upsertApplication(app);
    }
  };
  const timer = setInterval(() => void tick(), 4000);
  return () => clearInterval(timer);
}

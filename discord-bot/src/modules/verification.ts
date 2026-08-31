import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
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
  type Role
} from "discord.js";
import { mkdirSync, watch } from "node:fs";
import { dirname } from "node:path";
import { COLOR, embed, okEmbed } from "../lib/embeds.js";
import {
  ensureDataFiles,
  markVerifyGranted,
  pendingPluginVerifies,
  verifyKeysPath,
  type VerifyKey
} from "../lib/community-store.js";
import { readGuildStore } from "../lib/local-store.js";

export const VERIFY_BUTTON_ID = "verify:pass";
export const VERIFY_MODAL_ID = "verify:math";

function verifyModalId(a: number, b: number) {
  return `${VERIFY_MODAL_ID}:${a}:${b}`;
}

function parseVerifyModal(customId: string): { a: number; b: number } | null {
  if (!customId.startsWith(`${VERIFY_MODAL_ID}:`)) return null;
  const parts = customId.slice(VERIFY_MODAL_ID.length + 1).split(":");
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || a > 20 || b < 1 || b > 20) return null;
  return { a, b };
}

function parseSum(raw: string) {
  const cleaned = String(raw || "")
    .trim()
    .replace(",", ".")
    .replace(/[^\d.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function verifiedRole(guild: Guild, settings: { verifiedRoleId?: string; playerRoleId?: string }) {
  return (
    guild.roles.cache.get(settings.verifiedRoleId || "") ||
    guild.roles.cache.get(settings.playerRoleId || "") ||
    guild.roles.cache.find((role) => role.name.toLowerCase() === "gracz" && !role.managed) ||
    null
  );
}

async function grantPlayerRole(member: GuildMember, role: Role, reason: string) {
  if (member.roles.cache.has(role.id)) return true;
  try {
    await member.roles.add(role, reason);
    return true;
  } catch (error) {
    console.error("[verify] ranga Gracz:", error instanceof Error ? error.message : error);
    return false;
  }
}

const inflightGrants = new Set<string>();

async function completePluginVerify(client: Client, key: VerifyKey) {
  if (inflightGrants.has(key.code)) return;
  inflightGrants.add(key.code);
  try {
    const guild = client.guilds.cache.get(key.guildId) || (await client.guilds.fetch(key.guildId).catch(() => null));
    if (!guild) return;
    const member = await guild.members.fetch(key.discordId).catch(() => null);
    if (!member) return;
    markVerifyGranted(key.code);
    const nick = key.nick ? ` Nick MC: **${key.nick}**.` : "";
    await member
      .send({
        embeds: [okEmbed("Konto powiązane", `Plugin przyjął \`/klucz\`. Discord i Minecraft są spięte.${nick}`)]
      })
      .catch(() => undefined);
    console.log(`[link] plugin: ${member.user.tag} ↔ ${key.nick || key.code}`);
  } finally {
    inflightGrants.delete(key.code);
  }
}

async function flushPluginVerifies(client: Client) {
  for (const key of pendingPluginVerifies()) {
    await completePluginVerify(client, key);
  }
}

/** Po `/klucz` z kodem Discorda — priv o powiązaniu, bez rangi Gracz. */
export function registerVerifyFromPlugin(client: Client) {
  const tick = () => void flushPluginVerifies(client);
  const timer = setInterval(tick, 2500);
  let closer: { close: () => void } | undefined;
  try {
    ensureDataFiles();
    const file = verifyKeysPath();
    mkdirSync(dirname(file), { recursive: true });
    closer = watch(file, () => tick());
  } catch (error) {
    console.warn("[verify] watch kluczy:", error instanceof Error ? error.message : error);
  }
  client.once("clientReady", tick);
  client.once("ready", tick);
  return () => {
    clearInterval(timer);
    closer?.close();
  };
}

function settingsForGuild(guildId: string) {
  return readGuildStore(guildId).discord;
}

export async function handleVerifyButton(interaction: ButtonInteraction) {
  if (interaction.customId !== VERIFY_BUTTON_ID) return;
  if (!interaction.guild || !interaction.member) {
    await interaction.reply({ content: "Tylko na serwerze.", flags: MessageFlags.Ephemeral });
    return;
  }
  const settings = settingsForGuild(interaction.guild.id);
  const member = await interaction.guild.members.fetch(interaction.user.id);
  const role = verifiedRole(interaction.guild, settings);
  if (!role) {
    await interaction.reply({
      content: "Brak rangi Gracz. Administrator musi wpisać `/setup`.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }
  if (member.roles.cache.has(role.id)) {
    const linkId = settings.linkChannelId;
    await interaction.reply({
      embeds: [
        okEmbed(
          "Już zweryfikowany",
          [
            "Masz rangę **Gracz**.",
            linkId
              ? `Konto Minecraft spinasz na kanale <#${linkId}> — kod z Discorda albo z gry.`
              : "Konto Minecraft spinasz na kanale **klucz** (kod z Discorda albo z gry)."
          ].join("\n")
        )
      ],
      flags: MessageFlags.Ephemeral
    });
    return;
  }
  const a = 2 + Math.floor(Math.random() * 9);
  const b = 2 + Math.floor(Math.random() * 9);
  const modal = new ModalBuilder().setCustomId(verifyModalId(a, b)).setTitle("Weryfikacja");
  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId("sum")
        .setLabel(`${a} + ${b} = ?`)
        .setStyle(TextInputStyle.Short)
        .setPlaceholder("Wpisz sam wynik, np. 12")
        .setRequired(true)
        .setMaxLength(4)
    )
  );
  await interaction.showModal(modal);
}

export async function handleVerifyModal(interaction: ModalSubmitInteraction) {
  if (!interaction.customId.startsWith(`${VERIFY_MODAL_ID}:`) && interaction.customId !== VERIFY_MODAL_ID) {
    return;
  }
  if (!interaction.guild || !interaction.member) {
    await interaction.reply({ content: "Tylko na serwerze.", flags: MessageFlags.Ephemeral });
    return;
  }
  const challenge = parseVerifyModal(interaction.customId);
  if (!challenge) {
    await interaction.reply({
      content: "Zadanie wygasło. Kliknij **Zweryfikuj** jeszcze raz.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }
  const typed = interaction.fields.getTextInputValue("sum");
  const given = parseSum(typed);
  if (!Number.isFinite(given) || given !== challenge.a + challenge.b) {
    await interaction.reply({
      content: `Zły wynik. ${challenge.a} + ${challenge.b} to nie ${typed || "?"}. Kliknij **Zweryfikuj** i policz jeszcze raz.`,
      flags: MessageFlags.Ephemeral
    });
    return;
  }
  const settings = settingsForGuild(interaction.guild.id);
  const member = await interaction.guild.members.fetch(interaction.user.id);
  const role = verifiedRole(interaction.guild, settings);
  if (!role) {
    await interaction.reply({ content: "Brak rangi Gracz. `/setup`.", flags: MessageFlags.Ephemeral });
    return;
  }
  const granted = await grantPlayerRole(member, role, "Eternal Forest — weryfikacja (cyfra + cyfra)");
  const linkId = settings.linkChannelId;
  await interaction.reply({
    embeds: [
      okEmbed(
        "Weryfikacja zaliczona",
        [
          `**${challenge.a} + ${challenge.b} = ${challenge.a + challenge.b}** — git.`,
          granted
            ? "Masz rangę **Gracz** — czat, głosowe i tickety odblokowane."
            : "Wynik OK, ale rangi Gracz bot nie nadał. Postaw rolę bota wyżej niż Gracz i kliknij jeszcze raz.",
          "",
          linkId
            ? `Konto Minecraft: <#${linkId}> — **Kod z Discorda** albo **Kod z Minecraft**.`
            : "Konto Minecraft spinasz na kanale **klucz**."
        ].join("\n")
      )
    ],
    flags: MessageFlags.Ephemeral
  });
}

export function verificationOverwrites(guildId: string, botId: string) {
  return [
    {
      id: guildId,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
      deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.AddReactions]
    },
    {
      id: botId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ManageChannels
      ]
    }
  ];
}

export function verifiedAccessOverwrites(guildId: string, botId: string, verified: Role, staff: Role[]) {
  return [
    { id: guildId, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: verified.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AddReactions,
        PermissionFlagsBits.UseExternalEmojis,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak
      ]
    },
    {
      id: botId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak
      ]
    },
    ...staff.map((role) => ({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.MuteMembers,
        PermissionFlagsBits.MoveMembers
      ]
    }))
  ];
}

/** Regulamin, ogłoszenia, o-serwerze: gracze czytają, staff pisze. */
export function readOnlyOverwrites(guildId: string, botId: string, verified: Role, staff: Role[]) {
  return [
    { id: guildId, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: verified.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AddReactions],
      deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.CreatePrivateThreads]
    },
    {
      id: botId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AttachFiles
      ]
    },
    ...staff.map((role) => ({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AttachFiles
      ]
    }))
  ];
}

const VOICE_DENY_EVERYONE = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.Connect,
  PermissionFlagsBits.Speak,
  PermissionFlagsBits.Stream,
  PermissionFlagsBits.UseVAD,
  PermissionFlagsBits.UseSoundboard
];

const VOICE_LISTEN = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.Connect,
  PermissionFlagsBits.Speak,
  PermissionFlagsBits.UseVAD,
  PermissionFlagsBits.Stream
];

const VOICE_STAFF = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.Connect,
  PermissionFlagsBits.Speak,
  PermissionFlagsBits.UseVAD,
  PermissionFlagsBits.Stream,
  PermissionFlagsBits.MuteMembers,
  PermissionFlagsBits.DeafenMembers,
  PermissionFlagsBits.MoveMembers,
  PermissionFlagsBits.PrioritySpeaker
];

const VOICE_BOT = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.Connect,
  PermissionFlagsBits.Speak,
  PermissionFlagsBits.UseVAD,
  PermissionFlagsBits.MuteMembers,
  PermissionFlagsBits.DeafenMembers,
  PermissionFlagsBits.MoveMembers,
  PermissionFlagsBits.ManageChannels
];

function uniqueRoles(roles: Role[]) {
  const seen = new Set<string>();
  return roles.filter((role) => {
    if (!role?.id || seen.has(role.id)) return false;
    seen.add(role.id);
    return true;
  });
}

function everyoneLocked(guildId: string) {
  return { id: guildId, deny: VOICE_DENY_EVERYONE };
}

function botVoice(botId: string) {
  return { id: botId, allow: VOICE_BOT };
}

/** Ogólny / AFK / muzyka: Gracz + VIP+ widzą i wchodzą, staff moderuje, reszta nie widzi. */
export function voiceAccessOverwrites(
  guildId: string,
  botId: string,
  verified: Role,
  staff: Role[],
  extraListen: Role[] = []
) {
  return [
    everyoneLocked(guildId),
    ...uniqueRoles([verified, ...extraListen]).map((role) => ({ id: role.id, allow: VOICE_LISTEN })),
    botVoice(botId),
    ...uniqueRoles(staff).map((role) => ({ id: role.id, allow: VOICE_STAFF }))
  ];
}

/** Tylko administracja (Helper i wyżej). */
export function staffVoiceOverwrites(guildId: string, botId: string, staff: Role[]) {
  return [everyoneLocked(guildId), botVoice(botId), ...uniqueRoles(staff).map((role) => ({ id: role.id, allow: VOICE_STAFF }))];
}

/** Kanały-liczniki: widać nazwę, nie da się wejść. */
export function statsVoiceOverwrites(guildId: string, botId: string, verified: Role, staff: Role[], extraListen: Role[] = []) {
  return [
    {
      id: guildId,
      deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
    },
    ...uniqueRoles([verified, ...extraListen]).map((role) => ({
      id: role.id,
      allow: [PermissionFlagsBits.ViewChannel],
      deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream]
    })),
    {
      id: botId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageRoles
      ]
    },
    ...uniqueRoles(staff).map((role) => ({
      id: role.id,
      allow: [PermissionFlagsBits.ViewChannel],
      deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
    }))
  ];
}

/** Gracz widzi kanał, nie wejdzie. Staff wciąga z poczekalni. */
export function lookDontJoinVoiceOverwrites(guildId: string, botId: string, verified: Role, staff: Role[]) {
  return [
    everyoneLocked(guildId),
    ...uniqueRoles([verified]).map((role) => ({
      id: role.id,
      allow: [PermissionFlagsBits.ViewChannel],
      deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream]
    })),
    botVoice(botId),
    ...uniqueRoles(staff).map((role) => ({ id: role.id, allow: VOICE_STAFF }))
  ];
}

export function verificationPanel() {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(VERIFY_BUTTON_ID).setLabel("Zweryfikuj").setStyle(ButtonStyle.Success)
  );
  return {
    embeds: [
      embed("Weryfikacja")
        .setColor(COLOR.gold)
        .setDescription(
          [
            "Żeby wejść na **Easy HC** i resztę Discorda:",
            "1. Przeczytaj regulamin (jedno życie, trudność Easy).",
            "2. Kliknij **Zweryfikuj**.",
            "3. Policz **cyfra + cyfra** — ranga **Gracz**.",
            "4. Kanał **klucz** — powiąż Minecraft (`/klucz`).",
            "",
            "Weryfikacja = akceptacja zasad Easy HC. Śmierć w grze nie jest błędem serwera.",
            "Wulgaryzmy na czacie: ostrzeżenie, potem timeout."
          ].join("\n")
        )
        .addFields({
          name: "Co dostajesz",
          value: "Rangę Gracz, czat, głosowe, tickety i wejście na Easy HC. `/klucz` na osobnym kanale.",
          inline: false
        })
    ],
    components: [row]
  };
}

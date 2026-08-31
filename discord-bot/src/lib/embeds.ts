import { EmbedBuilder, MessageFlags, type ChatInputCommandInteraction, type InteractionReplyOptions } from "discord.js";

export const EPHEMERAL = MessageFlags.Ephemeral;
import { ApiError } from "./api.js";
import { config } from "../config.js";

export const COLOR = {
  forest: 0x5d7a62,
  moss: 0x8fbc8f,
  gold: 0xc9a227,
  ok: 0x4f8f6a,
  warn: 0xd4a017,
  err: 0xc45c5c,
  info: 0x6b8e9f,
  ink: 0x1c241e
};

function brandName() {
  return config.serverName || "Eternal Forest";
}

/** Wspólny wygląd: autor, stopka, czas. */
export function brand(e: EmbedBuilder) {
  if (!e.data.author) {
    e.setAuthor({ name: brandName() });
  }
  if (!e.data.footer) {
    e.setFooter({ text: brandName() });
  }
  if (!e.data.timestamp) {
    e.setTimestamp();
  }
  return e;
}

export function embed(title: string, description?: string, color = COLOR.forest) {
  const e = new EmbedBuilder().setColor(color).setTitle(title);
  if (description) e.setDescription(description);
  return brand(e);
}

export function errorEmbed(message: string) {
  return embed("Nie tym razem", message, COLOR.err);
}

export function okEmbed(title: string, description?: string) {
  return embed(title, description, COLOR.ok);
}

export function warnEmbed(title: string, description?: string) {
  return embed(title, description, COLOR.warn);
}

export async function respond(
  interaction: ChatInputCommandInteraction,
  options: InteractionReplyOptions | string
) {
  const raw: InteractionReplyOptions = typeof options === "string" ? { content: options } : { ...options };
  if (raw.ephemeral) {
    raw.flags = MessageFlags.Ephemeral;
    delete raw.ephemeral;
  }
  if (interaction.deferred || interaction.replied) {
    const { flags: _flags, ...edit } = raw;
    await interaction.editReply(edit);
    return;
  }
  await interaction.reply(raw);
}

export async function handleCommandError(interaction: ChatInputCommandInteraction, error: unknown) {
  const raw =
    error instanceof ApiError
      ? error.message
      : error instanceof Error
        ? error.message
        : "Nieoczekiwany błąd.";
  const aborted =
    (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) ||
    /aborted|The operation was aborted/i.test(raw);
  const message = aborted
    ? "Timeout przy YouTube albo kanale głosowym. Spróbuj jeszcze raz albo wklej link SoundCloud."
    : raw === "Unknown Message"
      ? "Kanał zniknął w trakcie komendy (np. /setup). Sprawdź nowe kanały — setup i tak doszedł do końca."
      : raw;
  console.error("[cmd]", interaction.commandName, raw);
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ embeds: [errorEmbed(message)] });
    } else {
      await interaction.reply({
        embeds: [errorEmbed(message)],
        flags: MessageFlags.Ephemeral
      } as InteractionReplyOptions);
    }
  } catch {
    /* interaction wygasła */
  }
}

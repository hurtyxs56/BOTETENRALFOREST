import { type Client, type GuildMember, type Message, type TextChannel } from "discord.js";
import { warnEmbed } from "../lib/embeds.js";
import { getAutomodSettings, getDiscordSettings, type AutomodSettings } from "../lib/settings.js";
import { addSwearStrike, swearNextHint } from "../lib/swear-strikes.js";

const floodBuckets = new Map<string, number[]>();
const lastContent = new Map<string, { content: string; count: number }>();

function fold(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[0@]/g, "o")
    .replace(/[1!]/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/\$/g, "s")
    .replace(/[^a-z0-9]/g, "")
    .replace(/(.)\1+/g, "$1");
}

function isFlood(key: string, settings: AutomodSettings) {
  const now = Date.now();
  const arr = (floodBuckets.get(key) || []).filter((t) => now - t < settings.floodWindowMs);
  arr.push(now);
  floodBuckets.set(key, arr);
  return arr.length > settings.floodMax;
}

function isSpam(key: string, content: string) {
  const prev = lastContent.get(key);
  if (prev && prev.content === content && content.length > 3) {
    prev.count += 1;
    return prev.count >= 3;
  }
  lastContent.set(key, { content, count: 1 });
  return false;
}

function capsRatio(content: string) {
  const letters = content.replace(/[^a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, "");
  if (letters.length < 8) return 0;
  const upper = letters.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, "").length;
  return upper / letters.length;
}

function hasBadWord(content: string, list: string[]) {
  const hay = fold(content);
  if (!hay) return false;
  return list.some((word) => {
    const needle = fold(word);
    return needle.length >= 3 && hay.includes(needle);
  });
}

function detect(content: string, message: Message, settings: AutomodSettings): string | null {
  if (settings.badWords && hasBadWord(content, settings.badWordsList || [])) return "wulgaryzm";
  if (settings.discordInvites && /(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\//i.test(content)) {
    return "zaproszenie Discord";
  }
  if (
    settings.ads &&
    (/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/.test(content) ||
      /\b(?:play|mc)\.[a-z0-9.-]+\.[a-z]{2,}\b/i.test(content) ||
      /(?:dołącz|join).{0,24}(?:serwer|server)/i.test(content))
  ) {
    return "reklama / IP";
  }
  if (settings.links && /https?:\/\/\S+/i.test(content)) {
    return "link";
  }
  if (settings.mentionSpam && message.mentions.users.size + message.mentions.roles.size > settings.maxMentions) {
    return "spam wzmianek";
  }
  if (settings.caps && capsRatio(content) >= settings.capsRatio) {
    return "caps";
  }
  const key = `${message.guildId}:${message.author.id}`;
  if (settings.flood && isFlood(key, settings)) return "flood";
  if (settings.spam && isSpam(key, content)) return "spam";
  return null;
}

function isExempt(member: GuildMember | null, settings: AutomodSettings, staffRoleIds: string[]) {
  if (!member) return false;
  const exemptIds = [...(settings.exemptRoleIds || []), ...(settings.exemptRoleIds?.length ? [] : staffRoleIds)].filter(
    Boolean
  );
  if (exemptIds.length) {
    return member.roles.cache.some((role) => exemptIds.includes(role.id));
  }
  const immune = new Set(["wlasciciel", "owner", "technik", "admin", "moderator", "helper", "bot"]);
  return member.roles.cache.some((role) => immune.has(fold(role.name)));
}

async function logViolation(
  message: Message,
  reason: string,
  extra: { kara: string; strikes?: number }
) {
  const settings = await getDiscordSettings(message.guildId || undefined);
  if (!settings.logsChannelId || !message.guild) return;
  const channel = await message.guild.channels.fetch(settings.logsChannelId).catch(() => null);
  if (!channel || !channel.isTextBased() || channel.isDMBased()) return;
  const log = warnEmbed("AutoMod", `Wiadomość skasowana — **${reason}**.`).addFields(
    { name: "Kto", value: `${message.author} \`${message.author.tag}\``, inline: true },
    { name: "Kanał", value: `${message.channel}`, inline: true },
    { name: "Kara", value: extra.kara, inline: true },
    { name: "Treść", value: `\`\`\`\n${(message.content || "—").slice(0, 900)}\n\`\`\`` }
  );
  if (extra.strikes) log.addFields({ name: "Wulgaryzmy dziś", value: String(extra.strikes), inline: true });
  await (channel as TextChannel).send({ embeds: [log] });
}

async function privateNotice(message: Message, body: { title: string; description: string }) {
  try {
    await message.author.send({ embeds: [warnEmbed(body.title, body.description)] });
  } catch {
    console.warn(`[automod] nie wysłano prywatnej kary do ${message.author.id} (zamknięte DM)`);
  }
}

async function punishSwear(message: Message, member: GuildMember | null) {
  const strike = addSwearStrike(message.guildId!, message.author.id);
  let applied = strike.label;
  if (strike.type === "timeout" && strike.seconds > 0) {
    if (member?.moderatable) {
      await member.timeout(strike.seconds * 1000, `AutoMod: wulgaryzm (${strike.count})`).catch(() => undefined);
    } else {
      applied = `${strike.label} (nie dało się nałożyć — ranga bota za nisko)`;
    }
  }
  await privateNotice(message, {
    title: "⚠️ OSTRZEŻENIE",
    description: [
      "Twoja wiadomość została wykryta jako niedozwolona.",
      "",
      `Otrzymujesz: **${strike.label}** (#${strike.count}).`,
      swearNextHint(strike.count)
    ].join("\n")
  });
  await logViolation(message, "wulgaryzm", { kara: applied, strikes: strike.count });
}

async function punishOther(message: Message, member: GuildMember | null, reason: string, timeoutSeconds: number) {
  let kara = "usunięcie wiadomości";
  if (timeoutSeconds > 0 && member?.moderatable) {
    await member.timeout(timeoutSeconds * 1000, `AutoMod: ${reason}`).catch(() => undefined);
    kara = `usunięcie + timeout ${timeoutSeconds}s`;
  }
  await privateNotice(message, {
    title: "⚠️ OSTRZEŻENIE",
    description: [
      "Twoja wiadomość została wykryta jako niedozwolona.",
      "",
      `**Powód:** ${reason}`,
      `**Kara:** ${kara}`
    ].join("\n")
  });
  await logViolation(message, reason, { kara });
}

export function registerAutomod(client: Client) {
  client.on("messageCreate", async (message) => {
    try {
      if (!message.guild || message.author.bot || !message.content) return;
      const member = (message.member as GuildMember | null) || (await message.guild.members.fetch(message.author.id).catch(() => null));
      const settings = await getAutomodSettings(message.guild.id);
      const discord = await getDiscordSettings(message.guild.id);
      if (isExempt(member, settings, discord.staffRoleIds || [])) return;

      const reason = detect(message.content, message, settings);
      if (!reason) return;

      await message.delete().catch(() => undefined);
      if (reason === "wulgaryzm") {
        await punishSwear(message, member);
        return;
      }
      await punishOther(message, member, reason, settings.timeoutSeconds);
    } catch (error) {
      console.error("[automod]", error instanceof Error ? error.message : error);
    }
  });
}

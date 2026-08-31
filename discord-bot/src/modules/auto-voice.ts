import {
  ChannelType,
  PermissionFlagsBits,
  Events,
  type Client,
  type Guild,
  type VoiceChannel
} from "discord.js";

const TEMP_PREFIX = "「🔊」《MAX";
const GENERATOR_PARENT_RE = /maxy/i;

function parseLimit(name: string): number | null {
  const m = name.match(/MAX\s*(\d+)/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 2 && n <= 7 ? n : null;
}

function isGenerator(channel: VoiceChannel) {
  if (channel.type !== ChannelType.GuildVoice) return false;
  const limit = parseLimit(channel.name);
  const exact = /^「🔊」《MAX\s*\d+》$/i.test(channel.name.trim());
  return Boolean(limit && exact && channel.parent && GENERATOR_PARENT_RE.test(channel.parent.name));
}

function tempName(guild: Guild, memberName: string, limit: number) {
  const clean = memberName.replace(/[\\/:*?"<>|]/g, "").trim() || "Gracz";
  const base = `「🔊」《MAX ${limit}》 ${clean}`.slice(0, 100);
  let name = base;
  let i = 2;
  while (guild.channels.cache.some((c) => c.type === ChannelType.GuildVoice && c.name === name)) {
    name = `${base.slice(0, 95)}-${i++}`;
  }
  return name;
}

const creating = new Set<string>();
const owned = new Set<string>();

async function createAutoChannel(guild: Guild, generator: VoiceChannel, memberId: string) {
  const limit = parseLimit(generator.name);
  if (!limit || creating.has(memberId)) return;
  creating.add(memberId);
  try {
    const member = await guild.members.fetch(memberId).catch(() => null);
    if (!member || !member.voice.channel || member.voice.channel.id !== generator.id) return;

    const channel = await guild.channels.create({
      name: tempName(guild, member.displayName || member.user.username, limit),
      type: ChannelType.GuildVoice,
      parent: generator.parentId || undefined,
      userLimit: limit,
      permissionOverwrites: [
        {
          id: member.id,
          allow: [
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.MoveMembers,
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.Stream
          ]
        }
      ],
      reason: `Eternal Forest — auto kanał MAX ${limit}`
    });

    owned.add(channel.id);
    try {
      await member.voice.setChannel(channel, "Eternal Forest — auto kanał");
    } catch {
      owned.delete(channel.id);
      await channel.delete("Eternal Forest — nie udało się przenieść właściciela").catch(() => undefined);
    }
  } finally {
    creating.delete(memberId);
  }
}

async function cleanup(channel: VoiceChannel) {
  if (!owned.has(channel.id) || channel.members.size > 0) return;
  owned.delete(channel.id);
  await channel.delete("Eternal Forest — pusty auto kanał").catch(() => undefined);
}

export function registerAutoVoice(client: Client) {
  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    const oldChannel = oldState.channel;
    const newChannel = newState.channel;

    if (
      newChannel &&
      newState.member &&
      !newState.member.user.bot &&
      newChannel.type === ChannelType.GuildVoice &&
      isGenerator(newChannel as VoiceChannel)
    ) {
      void createAutoChannel(newState.guild, newChannel as VoiceChannel, newState.member.id);
    }

    if (oldChannel && oldChannel.type === ChannelType.GuildVoice) {
      void cleanup(oldChannel as VoiceChannel);
    }
  });

  client.once(Events.ClientReady, async () => {
    for (const guild of client.guilds.cache.values()) {
      for (const channel of guild.channels.cache.values()) {
        if (
          channel.type === ChannelType.GuildVoice &&
          channel.name.startsWith(TEMP_PREFIX) &&
          channel.members.size === 0
        ) {
          // Nie usuwamy generatorów MAX 2–7; usuwamy tylko kanały, które bot utworzył
          // w poprzedniej sesji, gdy były oznaczone prefiksem i nie są generatorami.
          if (parseLimit(channel.name) !== null && !isGenerator(channel as VoiceChannel)) {
            await channel.delete("Eternal Forest — czyszczenie pustych auto kanałów").catch(() => undefined);
          }
        }
      }
    }
  });
}

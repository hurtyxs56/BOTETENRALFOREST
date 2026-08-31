import { ChannelType, Events, type Client, type GuildMember, type TextChannel, type VoiceBasedChannel } from "discord.js";
import { readVoiceTime, voiceJoin, voiceLeave } from "../lib/voice-time-store.js";

function meta(member: GuildMember) {
  return {
    displayName: member.displayName,
    username: member.user.username,
    avatar: member.user.displayAvatarURL({ size: 64 })
  };
}

function humans(channel: VoiceBasedChannel | null) {
  if (!channel) return [];
  return [...channel.members.values()].filter((m) => !m.user.bot);
}

async function notify(client: Client, guildId: string, text: string) {
  const data = readVoiceTime();
  if (!data.settings.notifyJoinLeave && !data.settings.notifyServer) return;
  const channelId = data.settings.reportChannelId;
  if (!channelId) return;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  const ch = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
  if (!ch || ch.type !== ChannelType.GuildText) return;
  await (ch as TextChannel).send({ content: text }).catch(() => undefined);
}

export function registerVoiceTime(client: Client) {
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    const member = (newState.member || oldState.member) as GuildMember | null;
    if (!member || member.user.bot) return;
    const settings = readVoiceTime().settings;
    if (!settings.enabled) return;

    const left = oldState.channel && oldState.channelId !== newState.channelId;
    const joined = newState.channel && oldState.channelId !== newState.channelId;

    if (left) {
      const ms = voiceLeave(member.id, meta(member));
      if (settings.notifyJoinLeave && oldState.channel) {
        await notify(client, member.guild.id, `📤 **${member.displayName}** wyszedł z ${oldState.channel} (${Math.round(ms / 1000)} s).`);
      }
    }
    if (joined && newState.channel) {
      voiceJoin(member.id, meta(member));
      if (settings.notifyJoinLeave) {
        await notify(client, member.guild.id, `📥 **${member.displayName}** wszedł na ${newState.channel}.`);
      }
    }
  });

  client.on(Events.ClientReady, () => {
    for (const guild of client.guilds.cache.values()) {
      for (const member of guild.members.cache.values()) {
        if (member.user.bot) continue;
        if (member.voice.channel && humans(member.voice.channel).length) {
          voiceJoin(member.id, meta(member));
        }
      }
    }
  });
}

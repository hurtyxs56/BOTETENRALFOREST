import { ChannelType, type Client } from "discord.js";
import { getDiscordSettings } from "../lib/settings.js";
import { apiSafe } from "../lib/api.js";
import type { McStatus } from "../types.js";

export function registerStats(client: Client) {
  const tick = async () => {
    const settings = await getDiscordSettings();
    for (const guild of client.guilds.cache.values()) {
      if (settings.memberCountChannelId) {
        const ch = guild.channels.cache.get(settings.memberCountChannelId);
        if (ch && (ch.type === ChannelType.GuildVoice || ch.type === ChannelType.GuildText)) {
          const name = `「👥」《${guild.memberCount}》`;
          if (ch.name !== name) await ch.setName(name).catch(() => undefined);
        }
      }
      if (settings.onlineCountChannelId) {
        const online =
          guild.members.cache.filter((m) => m.presence && m.presence.status !== "offline").size || guild.memberCount;
        const ch = guild.channels.cache.get(settings.onlineCountChannelId);
        if (ch && (ch.type === ChannelType.GuildVoice || ch.type === ChannelType.GuildText)) {
          const status = await apiSafe<McStatus>("/status");
          const name = status?.online
            ? `「🎮」《${status.playerCount ?? 0}/${status.maxPlayers ?? 0}》`
            : `「🟢」《${online}》`;
          if (ch.name !== name) await ch.setName(name).catch(() => undefined);
        }
      }
    }
  };

  const timer = setInterval(() => void tick().catch(() => undefined), 10 * 60 * 1000);
  client.once("ready", () => {
    void tick().catch(() => undefined);
  });
  return () => clearInterval(timer);
}

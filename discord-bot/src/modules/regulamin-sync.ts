import { mkdirSync, watch } from "node:fs";
import { dirname } from "node:path";
import { ChannelType, type Client, type TextChannel } from "discord.js";
import { regulaminDataPath, regulaminEmbeds } from "../lib/regulamin.js";
import { getDiscordSettings } from "../lib/settings.js";
import { config } from "../config.js";

async function publish(client: Client) {
  const guild = client.guilds.cache.get(config.guildId) || client.guilds.cache.first();
  if (!guild) return;
  const settings = await getDiscordSettings(guild.id);
  const channelId = settings.regulaminChannelId;
  if (!channelId) return;
  const ch = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
  if (!ch || ch.type !== ChannelType.GuildText) return;
  const text = ch as TextChannel;
  const recent = await text.messages.fetch({ limit: 20 }).catch(() => null);
  if (recent) {
    for (const msg of recent.values()) {
      if (msg.author.id === client.user?.id) await msg.delete().catch(() => undefined);
    }
  }
  const sent = await text.send({ embeds: regulaminEmbeds(guild.name || config.serverName) });
  await sent.pin("Easy HC — regulamin").catch(() => undefined);
  console.log("[regulamin] opublikowano na", text.name);
}

export function registerRegulaminSync(client: Client) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void publish(client).catch((error) => {
      console.warn("[regulamin]", error instanceof Error ? error.message : error);
    }), 800);
  };
  const file = regulaminDataPath();
  mkdirSync(dirname(file), { recursive: true });
  let closer: { close: () => void } | undefined;
  try {
    closer = watch(file, () => schedule());
  } catch (error) {
    console.warn("[regulamin] watch:", error instanceof Error ? error.message : error);
  }
  client.once("clientReady", () => undefined);
  return () => {
    clearTimeout(timer);
    closer?.close();
  };
}

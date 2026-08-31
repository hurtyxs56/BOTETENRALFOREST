import type { Client, Message, TextChannel } from "discord.js";
import { api, apiSafe } from "../lib/api.js";
import { cacheGet, cacheSet } from "../lib/redis.js";
import { getDiscordSettings } from "../lib/settings.js";
import type { ChatRow } from "../types.js";

const localSeen = new Set<string>();

async function seen(id: string) {
  if (localSeen.has(id)) return true;
  const hit = await cacheGet(`ef:chat:seen:${id}`);
  return Boolean(hit);
}

async function mark(id: string) {
  localSeen.add(id);
  if (localSeen.size > 800) {
    const first = localSeen.values().next().value;
    if (first) localSeen.delete(first);
  }
  await cacheSet(`ef:chat:seen:${id}`, "1", 60 * 60 * 24);
}

export function registerChatRelay(client: Client) {
  const poll = async () => {
    const settings = await getDiscordSettings();
    if (!settings.chatMcChannelId) return;
    const data = await apiSafe<{ messages?: ChatRow[]; chat?: ChatRow[] }>("/chat", { query: { take: 5 } });
    const rows = [...(data?.messages || data?.chat || [])].reverse();
    if (!rows.length) return;
    const channel = await client.channels.fetch(settings.chatMcChannelId).catch(() => null);
    if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

    for (const row of rows) {
      if (!row.id || (await seen(row.id))) continue;
      if (row.source === "DISCORD") {
        await mark(row.id);
        continue;
      }
      await (channel as TextChannel).send({
        content: `**[MC] ${row.nick}:** ${row.content}`.slice(0, 1900)
      });
      await mark(row.id);
    }
  };

  const timer = setInterval(() => void poll().catch(() => undefined), 3000);
  client.once("ready", () => void poll().catch(() => undefined));

  client.on("messageCreate", async (message: Message) => {
    try {
      if (!message.guild || message.author.bot || !message.content) return;
      const settings = await getDiscordSettings();
      if (!settings.chatMcChannelId || message.channelId !== settings.chatMcChannelId) return;
      await api("/chat", {
        method: "POST",
        discordId: message.author.id,
        body: {
          nick: message.member?.displayName || message.author.username,
          content: message.content.slice(0, 500),
          source: "DISCORD",
          discordId: message.author.id
        }
      });
    } catch (error) {
      console.error("[chat-relay]", error instanceof Error ? error.message : error);
    }
  });

  return () => clearInterval(timer);
}

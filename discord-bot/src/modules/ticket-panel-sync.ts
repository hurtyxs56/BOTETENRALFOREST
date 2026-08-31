import { mkdirSync, watch } from "node:fs";
import { dirname, join } from "node:path";
import { ChannelType, type Client, type TextChannel } from "discord.js";
import { config } from "../config.js";
import { getDiscordSettings } from "../lib/settings.js";
import { ticketPanelPayload } from "./tickets.js";

function sendFile() {
  return join(process.cwd(), "data", "ticket-send.json");
}

async function publish(client: Client) {
  const guild = client.guilds.cache.get(config.guildId) || client.guilds.cache.first();
  if (!guild) return;
  const settings = await getDiscordSettings(guild.id);
  const channelId = settings.ticketPanelChannelId;
  if (!channelId) throw new Error("Brak kanału panelu ticketów. /setup");
  const ch = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
  if (!ch || ch.type !== ChannelType.GuildText) throw new Error("Kanał panelu ticketów nie istnieje.");
  const text = ch as TextChannel;
  const recent = await text.messages.fetch({ limit: 12 }).catch(() => null);
  if (recent) {
    for (const msg of recent.values()) {
      if (msg.author.id === client.user?.id) await msg.delete().catch(() => undefined);
    }
  }
  await text.send(ticketPanelPayload(guild.id));
  console.log("[tickets] wysłano panel na", text.name);
}

export function registerTicketPanelSync(client: Client) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void publish(client).catch((error) => {
        console.warn("[tickets] panel:", error instanceof Error ? error.message : error);
      });
    }, 600);
  };
  const file = sendFile();
  mkdirSync(dirname(file), { recursive: true });
  let closer: { close: () => void } | undefined;
  try {
    closer = watch(file, () => schedule());
  } catch (error) {
    console.warn("[tickets] watch:", error instanceof Error ? error.message : error);
  }
  return () => {
    clearTimeout(timer);
    closer?.close();
  };
}

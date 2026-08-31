import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Events, PermissionFlagsBits, type Client } from "discord.js";
import { getJanuszNowPlayingLabel } from "./music.js";
import { getAutomodSettings, getDiscordSettings } from "../lib/settings.js";

function statusPath() {
  return join(process.cwd(), "data", "panel-status.json");
}

async function snapshot(client: Client) {
  const guilds = [...client.guilds.cache.values()].map((guild) => ({
    id: guild.id,
    name: guild.name,
    members: guild.memberCount,
    channels: guild.channels.cache.size,
    roles: guild.roles.cache.filter((role) => role.id !== guild.id).size,
    online:
      guild.members.cache.filter((m) => m.presence && m.presence.status !== "offline").size || guild.memberCount
  }));
  const primary = client.guilds.cache.first();
  const automod = primary ? await getAutomodSettings(primary.id) : null;
  const discord = primary ? await getDiscordSettings(primary.id) : {};
  const staffRoleIds = discord.staffRoleIds || [];
  const staffUserIds = primary
    ? [
        primary.ownerId,
        ...primary.members.cache
          .filter((member) => staffRoleIds.some((id) => member.roles.cache.has(id)) || member.permissions.has(PermissionFlagsBits.Administrator))
          .map((member) => member.id)
      ].filter((id, index, all) => Boolean(id) && all.indexOf(id) === index)
    : [];
  return {
    ready: Boolean(client.user),
    botTag: client.user?.tag || null,
    botId: client.user?.id || null,
    staffUserIds,
    guilds,
    music: getJanuszNowPlayingLabel(),
      setup: {
      tickets: Boolean(discord.ticketsCategoryId),
      verify: Boolean(discord.verificationChannelId),
      link: Boolean(discord.linkChannelId),
      rules: Boolean(discord.regulaminChannelId),
      recruitment: Boolean(discord.recruitmentPanelChannelId),
      welcome: Boolean(discord.welcomeChannelId),
      goodbye: Boolean(discord.goodbyeChannelId),
      logs: Boolean(discord.logsChannelId)
    },
    automod: automod
      ? {
          spam: automod.spam,
          flood: automod.flood,
          ads: automod.ads,
          discordInvites: automod.discordInvites,
          links: automod.links,
          caps: automod.caps,
          badWords: automod.badWords,
          mentionSpam: automod.mentionSpam,
          badWordsList: automod.badWordsList || [],
          exemptRoleIds: automod.exemptRoleIds || [],
          roleCatalog: automod.roleCatalog || discord.roleCatalog || [],
          timeoutSeconds: automod.timeoutSeconds
        }
      : null,
    updatedAt: new Date().toISOString()
  };
}

export function registerPanelStatus(client: Client) {
  const tick = async () => {
    try {
      const data = await snapshot(client);
      const file = statusPath();
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(data), "utf8");
    } catch (error) {
      console.warn("[panel]", error instanceof Error ? error.message : error);
    }
  };
  const timer = setInterval(() => void tick(), 8_000);
  client.once(Events.ClientReady, () => void tick());
  return () => clearInterval(timer);
}

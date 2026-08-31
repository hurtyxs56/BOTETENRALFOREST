import { Events, type Client, type GuildMember } from "discord.js";
import { getDiscordSettings } from "../lib/settings.js";

export function registerAutorole(client: Client) {
  client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
    try {
      const settings = await getDiscordSettings(member.guild.id);
      if (!settings.autoroleEnabled) return;
      const roleId = settings.autoroleRoleId || settings.playerRoleId || settings.verifiedRoleId;
      if (!roleId) return;
      await member.roles.add(roleId, "Eternal Forest — autorole");
    } catch (error) {
      console.warn("[autorole]", error instanceof Error ? error.message : error);
    }
  });
}

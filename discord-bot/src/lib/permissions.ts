import {
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type GuildMember,
  type PermissionResolvable
} from "discord.js";
import { config } from "../config.js";

export function isStaffMember(member: GuildMember | null | undefined): boolean {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions.has(PermissionFlagsBits.ModerateMembers)) return true;
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return true;
  return config.staffRoleIds.some((id) => member.roles.cache.has(id));
}

export function staffRoleMentions() {
  return config.staffRoleIds.map((id) => `<@&${id}>`).join(" ");
}

export function requireDiscordPerm(interaction: ChatInputCommandInteraction, perm: PermissionResolvable, label: string) {
  const member = interaction.member as GuildMember | null;
  if (!member?.permissions.has(perm)) {
    throw new Error(`Brak uprawnienia Discord: ${label}`);
  }
}

export function requireStaff(interaction: ChatInputCommandInteraction) {
  if (!isStaffMember(interaction.member as GuildMember)) {
    throw new Error("Ta komenda jest dostępna tylko dla administracji.");
  }
}

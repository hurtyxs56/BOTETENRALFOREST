export const PERMISSIONS = {
  "minecraft.console": ["OWNER", "ADMIN"],
  "minecraft.ban": ["OWNER", "ADMIN", "MODERATOR"],
  "minecraft.kick": ["OWNER", "ADMIN", "MODERATOR", "HELPER"],
  "minecraft.mute": ["OWNER", "ADMIN", "MODERATOR", "HELPER"],
  "minecraft.whitelist": ["OWNER", "ADMIN"],
  "minecraft.command": ["OWNER", "ADMIN"],
  "minecraft.teleport": ["OWNER", "ADMIN", "MODERATOR"],
  "discord.moderation": ["OWNER", "ADMIN", "MODERATOR"],
  "tickets.manage": ["OWNER", "ADMIN", "MODERATOR", "HELPER", "SUPPORT"],
  "economy.manage": ["OWNER", "ADMIN"],
  "settings.manage": ["OWNER", "ADMIN"],
  "shop.manage": ["OWNER", "ADMIN"],
  "logs.view": ["OWNER", "ADMIN", "MODERATOR"],
  "giveaways.manage": ["OWNER", "ADMIN", "MODERATOR"],
  "events.manage": ["OWNER", "ADMIN", "MODERATOR"],
  "roles.manage": ["OWNER", "ADMIN"],
  "announcements.publish": ["OWNER", "ADMIN"],
  "news.manage": ["OWNER", "ADMIN"],
  "music.control": ["OWNER", "ADMIN", "MODERATOR", "HELPER"],
  "analytics.view": ["OWNER", "ADMIN"],
  "users.manage": ["OWNER", "ADMIN"],
  "automod.manage": ["OWNER", "ADMIN", "MODERATOR"],
  "integrations.manage": ["OWNER"]
} as const;

export type Permission = keyof typeof PERMISSIONS;
export type WebRole = "OWNER" | "ADMIN" | "MODERATOR" | "HELPER" | "SUPPORT" | "USER";

export const ROLE_RANK: Record<WebRole, number> = {
  OWNER: 100,
  ADMIN: 80,
  MODERATOR: 60,
  HELPER: 40,
  SUPPORT: 30,
  USER: 0
};

export function hasPermission(role: WebRole, extraPerms: string[], permission: Permission): boolean {
  if (role === "OWNER") return true;
  if (extraPerms.includes(permission) || extraPerms.includes("*")) return true;
  const allowed = PERMISSIONS[permission] as readonly string[];
  return allowed.includes(role);
}

export const AUTOMOD_DEFAULTS = {
  spam: true,
  flood: true,
  ads: true,
  discordInvites: true,
  links: true,
  caps: true,
  badWords: true,
  mentionSpam: true,
  badWordsList: ["dupa", "kurwa", "chuj", "pierdol"],
  maxMentions: 5,
  floodMax: 5,
  floodWindowMs: 5000,
  capsRatio: 0.75,
  timeoutSeconds: 60,
  exemptRoleIds: [] as string[]
};

export const SECRET_KEYS = [
  "DISCORD_TOKEN",
  "DISCORD_CLIENT_SECRET",
  "API_KEY",
  "BRIDGE_SECRET",
  "DATABASE_URL",
  "SESSION_SECRET",
  "LAVALINK_PASSWORD",
  "PAYMENT_WEBHOOK_SECRET",
  "RCON_PASSWORD",
  "POSTGRES_PASSWORD"
];

export function redactSecrets<T>(value: T): T {
  if (typeof value === "string") {
    return value as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const upper = k.toUpperCase();
      if (SECRET_KEYS.some((s) => upper.includes(s) || upper.includes("TOKEN") || upper.includes("PASSWORD") || upper.includes("SECRET") || upper.includes("API_KEY"))) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out as T;
  }
  return value;
}

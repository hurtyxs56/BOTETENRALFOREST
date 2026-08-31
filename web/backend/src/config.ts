export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  apiPort: Number(process.env.API_PORT || 4000),
  publicWebUrl: process.env.PUBLIC_WEB_URL || "http://localhost:3000",
  publicApiUrl: process.env.PUBLIC_API_URL || "http://localhost:4000",
  minecraftIp: process.env.MINECRAFT_IP || "89.144.32.66:10185",
  minecraftVersion: process.env.MINECRAFT_VERSION || "1.21.6",
  serverName: process.env.SERVER_NAME || "Eternal Forest",
  discord: {
    token: process.env.DISCORD_TOKEN || "",
    clientId: process.env.DISCORD_CLIENT_ID || "",
    clientSecret: process.env.DISCORD_CLIENT_SECRET || "",
    guildId: process.env.DISCORD_GUILD_ID || "",
    redirectUri: process.env.DISCORD_REDIRECT_URI || "http://localhost:4000/auth/discord/callback",
    invite: process.env.DISCORD_INVITE || "https://discord.gg/eternalforest",
    roles: {
      OWNER: process.env.DISCORD_ROLE_OWNER || "",
      ADMIN: process.env.DISCORD_ROLE_ADMIN || "",
      MODERATOR: process.env.DISCORD_ROLE_MODERATOR || "",
      HELPER: process.env.DISCORD_ROLE_HELPER || "",
      SUPPORT: process.env.DISCORD_ROLE_SUPPORT || ""
    }
  },
  databaseUrl: process.env.DATABASE_URL || "",
  redisUrl: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  sessionSecret: process.env.SESSION_SECRET || "",
  apiKey: process.env.API_KEY || "",
  bridgeSecret: process.env.BRIDGE_SECRET || "",
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || "",
  mcQueryHost: process.env.MC_QUERY_HOST || "89.144.32.66",
  mcQueryPort: Number(process.env.MC_QUERY_PORT || 10185)
};

export function assertConfig() {
  const missing: string[] = [];
  if (!config.databaseUrl) missing.push("DATABASE_URL");
  if (!config.sessionSecret || config.sessionSecret.length < 32) missing.push("SESSION_SECRET (>=32)");
  if (!config.apiKey) missing.push("API_KEY");
  if (!config.bridgeSecret) missing.push("BRIDGE_SECRET");
  if (missing.length) {
    throw new Error(`Brak konfiguracji: ${missing.join(", ")}`);
  }
}

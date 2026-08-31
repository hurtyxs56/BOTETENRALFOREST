import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

for (const envPath of [
  resolve(process.cwd(), ".env"),
  resolve(process.cwd(), "../.env"),
  resolve(process.cwd(), "../../.env"),
  "/home/container/.env"
]) {
  loadEnv({ path: envPath, override: false });
}
loadEnv();

function required(name: string, fallback = "") {
  return process.env[name] || fallback;
}

function localSiteUrl() {
  const port = required("SERVER_PORT", required("PORT", required("WEB_PORT", "26043")));
  return `http://127.0.0.1:${port}`;
}

/** Stary Next.js :4000 na GAMEHOST nie wstaje — bot gada z host-site w tym samym kontenerze. */
function apiBaseUrl() {
  const raw = (process.env.API_BASE_URL || process.env.PUBLIC_API_URL || "").replace(/\/$/, "");
  if (!raw || /:4000$/i.test(raw) || /89\.144\.32\.66:4000/i.test(raw)) {
    return localSiteUrl();
  }
  return raw;
}

export const config = {
  token: required("DISCORD_TOKEN"),
  clientId: required("DISCORD_CLIENT_ID"),
  guildId: required("DISCORD_GUILD_ID"),
  apiBaseUrl: apiBaseUrl(),
  apiKey: required("API_KEY"),
  redisUrl: required("REDIS_URL", "redis://127.0.0.1:6379"),
  publicWebUrl: required("PUBLIC_WEB_URL", "http://localhost:3000").replace(/\/$/, ""),
  serverName: required("SERVER_NAME", "Eternal Forest"),
  minecraftIp: required("MINECRAFT_IP", "89.144.32.66:10185"),
  lavalink: {
    host: required("LAVALINK_HOST", "127.0.0.1"),
    port: Number(required("LAVALINK_PORT", "2333")),
    password: required("LAVALINK_PASSWORD", "youshallnotpass")
  },
  spotify: {
    clientId: required("SPOTIFY_CLIENT_ID"),
    clientSecret: required("SPOTIFY_CLIENT_SECRET")
  },
  staffRoleIds: [
    process.env.DISCORD_ROLE_OWNER,
    process.env.DISCORD_ROLE_ADMIN,
    process.env.DISCORD_ROLE_MODERATOR,
    process.env.DISCORD_ROLE_HELPER,
    process.env.DISCORD_ROLE_SUPPORT
  ].filter((id): id is string => Boolean(id))
};

export function assertBotConfig() {
  const missing: string[] = [];
  if (!config.token) missing.push("DISCORD_TOKEN");
  if (!config.clientId) missing.push("DISCORD_CLIENT_ID");
  if (!config.apiKey) missing.push("API_KEY");
  if (missing.length) {
    throw new Error(`Brak konfiguracji bota: ${missing.join(", ")}`);
  }
}

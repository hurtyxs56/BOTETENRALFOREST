import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { assertBotConfig, config } from "./config.js";
import { registerSlashCommands } from "./commands/register.js";
import { registerInteractions } from "./commands/handle.js";
import { connectRedis, disconnectRedis } from "./lib/redis.js";
import { registerAutomod } from "./modules/automod.js";
import { registerChatRelay } from "./modules/chat-relay.js";
import { registerGiveaways } from "./modules/giveaways.js";
import { registerGuildBootstrap } from "./modules/guild-bootstrap.js";
import { registerLogs } from "./modules/logs.js";
import { MusicManager } from "./modules/music.js";
import { registerPresence } from "./modules/presence.js";
import { registerStats } from "./modules/stats.js";
import { registerWelcome } from "./modules/welcome.js";
import { registerPanelStatus } from "./modules/panel-status.js";
import { registerRecruitmentSync } from "./modules/recruitment.js";
import { registerVerifyFromPlugin } from "./modules/verification.js";
import { registerRegulaminSync } from "./modules/regulamin-sync.js";
import { registerAutorole } from "./modules/autorole.js";
import { registerVoiceTime } from "./modules/voice-time.js";
import { registerTicketPanelSync } from "./modules/ticket-panel-sync.js";
import { registerAutoVoice } from "./modules/auto-voice.js";
import { ensureDataFiles } from "./lib/community-store.js";
import { ensureRegulaminFile } from "./lib/regulamin.js";

assertBotConfig();
ensureDataFiles();
ensureRegulaminFile();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember]
});

const music = new MusicManager(client);
const cleanups: Array<() => void> = [];

registerAutomod(client);
registerWelcome(client);
registerLogs(client);
cleanups.push(registerStats(client));
cleanups.push(registerChatRelay(client));
cleanups.push(registerPresence(client));
cleanups.push(registerGiveaways(client));
registerGuildBootstrap(client);
registerAutoVoice(client);
registerInteractions(client, music);
cleanups.push(registerPanelStatus(client));
cleanups.push(registerRecruitmentSync(client));
cleanups.push(registerVerifyFromPlugin(client));
cleanups.push(registerRegulaminSync(client));
registerAutorole(client);
registerVoiceTime(client);
cleanups.push(registerTicketPanelSync(client));

let readyOnce = false;
async function onReady(readyClient: { user: { tag: string } }) {
  if (readyOnce) return;
  readyOnce = true;
  console.log(`[bot] Zalogowano jako ${readyClient.user.tag}`);
  console.log(`[bot] API (MC / panel): ${config.apiBaseUrl}`);
  try {
    await registerSlashCommands();
  } catch (error) {
    console.error("[bot] Rejestracja komend nie powiodła się:", error instanceof Error ? error.message : error);
  }
}
client.once(Events.ClientReady, onReady);

client.on(Events.Error, (error) => {
  console.error("[discord]", error.message);
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[bot] Zamykanie (${signal})...`);
  for (const stop of cleanups) stop();
  await music.destroy().catch(() => undefined);
  client.destroy();
  disconnectRedis();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

await connectRedis();
await client.login(config.token);

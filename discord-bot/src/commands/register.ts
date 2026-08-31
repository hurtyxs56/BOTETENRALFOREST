import { REST, Routes } from "discord.js";
import { config } from "../config.js";
import { buildCommands } from "./definitions.js";

export async function registerSlashCommands() {
  const rest = new REST({ version: "10" }).setToken(config.token);
  const body = buildCommands();
  if (config.guildId) {
    await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body });
    console.log(`[bot] Zarejestrowano ${body.length} komend na gildii`);
  } else {
    await rest.put(Routes.applicationCommands(config.clientId), { body });
    console.log(`[bot] Zarejestrowano ${body.length} komend globalnie`);
  }
}

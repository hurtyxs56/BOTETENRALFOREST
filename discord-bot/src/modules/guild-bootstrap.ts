import { Events, type Client, type Guild } from "discord.js";
import { bootstrapGuild, formatBootstrapSummary } from "../lib/bootstrap.js";
import { embed } from "../lib/embeds.js";

async function announce(guild: Guild, description: string) {
  const channel =
    guild.systemChannel ||
    guild.channels.cache.find((c) => c.isTextBased() && "send" in c && /ogłoszenia|ogloszenia/i.test((c as { name?: string }).name || "")) ||
    guild.channels.cache.find((c) => c.isTextBased() && "send" in c);
  if (!channel || !("send" in channel)) return;
  await (channel as { send: (p: unknown) => Promise<unknown> }).send({
    embeds: [embed("Eternal Forest Bot", description)]
  });
}

export function registerGuildBootstrap(client: Client) {
  client.on(Events.GuildCreate, async (guild) => {
    try {
      const result = await bootstrapGuild(guild);
      await announce(
        guild,
        [
          "Dziękuję za dodanie bota. Ustawiłem **standardowe rangi** i **kanały**.",
          "",
          formatBootstrapSummary(guild, result),
          "",
          "Komenda `/setup` uzupełnia brakujące rangi i kanały — bez duplikatów i bez kasowania serwera."
        ].join("\n")
      );
      console.log(`[bot] Bootstrap gildii ${guild.name} (${guild.id})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nieznany błąd bootstrapu";
      console.error(`[bot] Bootstrap ${guild.id}:`, message);
      await announce(
        guild,
        `Nie udało się utworzyć rang i kanałów automatycznie: ${message}\nNadaj botowi **Zarządzanie rolami** i **Zarządzanie kanałami**, potem wpisz \`/setup\`.`
      ).catch(() => undefined);
    }
  });
}

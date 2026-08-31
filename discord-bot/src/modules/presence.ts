import { ActivityType, Events, type Client } from "discord.js";
import { apiSafe } from "../lib/api.js";
import { getJanuszNowPlayingLabel } from "./music.js";
import type { McStatus } from "../types.js";

export function registerPresence(client: Client) {
  const tick = async () => {
    if (!client.user) return;
    const playing = getJanuszNowPlayingLabel();
    if (playing) {
      client.user.setPresence({
        status: "online",
        activities: [{ name: playing, type: ActivityType.Listening }]
      });
      return;
    }
    const status = await apiSafe<McStatus>("/status");
    if (!status) {
      client.user.setActivity("Eternal Forest", { type: ActivityType.Watching });
      return;
    }
    if (!status.online) {
      client.user.setPresence({
        status: "idle",
        activities: [{ name: "serwer offline", type: ActivityType.Watching }]
      });
      return;
    }
    client.user.setPresence({
      status: "online",
      activities: [
        {
          name: `${status.playerCount ?? 0}/${status.maxPlayers ?? 0} graczy`,
          type: ActivityType.Watching
        }
      ]
    });
  };

  const timer = setInterval(() => void tick().catch(() => undefined), 8_000);
  client.once(Events.ClientReady, () => void tick().catch(() => undefined));
  return () => clearInterval(timer);
}

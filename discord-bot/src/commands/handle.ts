import {
  Events,
  MessageFlags,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type ModalSubmitInteraction
} from "discord.js";
import { handleCommandError } from "../lib/embeds.js";
import { cmdEvent } from "./events.js";
import { cmdHelp, cmdIp, cmdLeaderboard, cmdOnline, cmdPanel, cmdPlayer, cmdRanks, cmdServer, cmdShop, cmdStatus, cmdVersion } from "./info.js";
import { cmdLink, cmdProfile, cmdUnlink } from "./link.js";
import { cmdMc } from "./minecraft.js";
import {
  cmdBan,
  cmdClear,
  cmdKick,
  cmdTimeout,
  cmdUnban,
  cmdWarn,
  cmdWarnings
} from "./moderation.js";
import { cmdSetup } from "./setup.js";
import { assertCommandAllowed } from "../lib/command-config.js";
import { cmdGiveaway, handleGiveawayButton } from "../modules/giveaways.js";
import { cmdMusic, type MusicManager } from "../modules/music.js";
import { cmdTicket, handleTicketButton, handleTicketModal, handleTicketSelect } from "../modules/tickets.js";
import { handleRecruitButton, handleRecruitModal } from "../modules/recruitment.js";
import { handleVerifyButton, handleVerifyModal } from "../modules/verification.js";
import { handleLinkModal, handleLinkPanelButton } from "../modules/link-panel.js";

type Handler = (i: ChatInputCommandInteraction) => Promise<void>;

export function registerInteractions(client: Client, music: MusicManager) {
  const handlers: Record<string, Handler> = {
    setup: cmdSetup,
    panel: cmdPanel,
    help: cmdHelp,
    status: cmdStatus,
    server: cmdServer,
    online: cmdOnline,
    ip: cmdIp,
    version: cmdVersion,
    link: cmdLink,
    unlink: cmdUnlink,
    profile: cmdProfile,
    player: cmdPlayer,
    ban: cmdBan,
    unban: cmdUnban,
    kick: cmdKick,
    timeout: cmdTimeout,
    warn: cmdWarn,
    warnings: cmdWarnings,
    clear: cmdClear,
    mc: cmdMc,
    ticket: cmdTicket,
    giveaway: cmdGiveaway,
    event: cmdEvent,
    leaderboard: cmdLeaderboard,
    shop: cmdShop,
    ranks: cmdRanks,
    music: (i) => cmdMusic(music, i)
  };

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        const run = handlers[interaction.commandName];
        if (!run) {
          await interaction.reply({ content: "Nieznana komenda.", flags: MessageFlags.Ephemeral });
          return;
        }
        assertCommandAllowed(interaction.commandName, interaction.user.id);
        await run(interaction);
        return;
      }
      if (interaction.isButton()) {
        await handleButtons(interaction);
        return;
      }
      if (interaction.isStringSelectMenu()) {
        if (interaction.customId.startsWith("ticket:")) {
          await handleTicketSelect(interaction);
        }
        return;
      }
      if (interaction.isModalSubmit()) {
        const modal = interaction as ModalSubmitInteraction;
        if (modal.customId.startsWith("verify:")) {
          await handleVerifyModal(modal);
          return;
        }
        if (modal.customId.startsWith("link:")) {
          await handleLinkModal(modal);
          return;
        }
        if (modal.customId.startsWith("recruit:")) {
          await handleRecruitModal(modal);
          return;
        }
        await handleTicketModal(modal);
      }
    } catch (error) {
      if (interaction.isChatInputCommand()) {
        await handleCommandError(interaction, error);
        return;
      }
      if (interaction.isRepliable()) {
        const msg = error instanceof Error ? error.message : "Błąd interakcji.";
        if (interaction.deferred || interaction.replied) await interaction.editReply({ content: msg }).catch(() => undefined);
        else await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => undefined);
      }
    }
  });
}

async function handleButtons(interaction: ButtonInteraction) {
  if (interaction.customId.startsWith("verify:")) {
    await handleVerifyButton(interaction);
    return;
  }
  if (interaction.customId.startsWith("link:")) {
    await handleLinkPanelButton(interaction);
    return;
  }
  if (interaction.customId.startsWith("recruit:")) {
    await handleRecruitButton(interaction);
    return;
  }
  if (interaction.customId.startsWith("ticket:")) {
    await handleTicketButton(interaction);
    return;
  }
  if (interaction.customId.startsWith("gw:enter:")) {
    await handleGiveawayButton(interaction);
  }
}

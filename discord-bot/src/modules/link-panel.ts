import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ModalSubmitInteraction
} from "discord.js";
import { apiSafe } from "../lib/api.js";
import { COLOR, embed, okEmbed } from "../lib/embeds.js";
import { issueVerifyKey, redeemMcCode } from "../lib/community-store.js";

export const LINK_DC_MC_ID = "link:dc-mc";
export const LINK_MC_DC_ID = "link:mc-dc";
export const LINK_MC_MODAL_ID = "link:mc-code";

function issueDcKey(member: { id: string; user: { tag: string }; guild: { id: string } }) {
  const key = issueVerifyKey({
    discordId: member.id,
    discordTag: member.user.tag,
    guildId: member.guild.id
  });
  void apiSafe("/link/discord", {
    method: "POST",
    discordId: member.id,
    body: { discordId: member.id, nick: "*", code: key.code }
  });
  return key;
}

export async function handleLinkPanelButton(interaction: ButtonInteraction) {
  if (interaction.customId !== LINK_DC_MC_ID && interaction.customId !== LINK_MC_DC_ID) return;
  if (!interaction.guild) {
    await interaction.reply({ content: "Tylko na serwerze.", flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === LINK_DC_MC_ID) {
    const member = await interaction.guild.members.fetch(interaction.user.id);
    const key = issueDcKey(member);
    await interaction.reply({
      embeds: [
        okEmbed(
          "Kod z Discorda → Minecraft",
          [
            `Twój kod: \`${key.code}\``,
            "",
            `Na serwerze wpisz: \`/klucz ${key.code}\``,
            "Plugin zwiąże konto. Kod żyje 24 godziny albo do użycia."
          ].join("\n")
        )
      ],
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const modal = new ModalBuilder().setCustomId(LINK_MC_MODAL_ID).setTitle("Kod z Minecraft");
  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId("code")
        .setLabel("Kod z gry (/klucz bez argumentów)")
        .setStyle(TextInputStyle.Short)
        .setPlaceholder("MC-XXXXXX")
        .setRequired(true)
        .setMaxLength(16)
    )
  );
  await interaction.showModal(modal);
}

export async function handleLinkModal(interaction: ModalSubmitInteraction) {
  if (interaction.customId !== LINK_MC_MODAL_ID) return;
  const typed = interaction.fields.getTextInputValue("code");
  const result = redeemMcCode(typed, interaction.user.id);
  if (!result.ok) {
    await interaction.reply({ content: result.reason, flags: MessageFlags.Ephemeral });
    return;
  }
  void apiSafe("/link/discord", {
    method: "POST",
    discordId: interaction.user.id,
    body: { discordId: interaction.user.id, nick: result.code.nick, code: result.code.code }
  });
  await interaction.reply({
    embeds: [
      okEmbed(
        "Konto powiązane",
        `Kod z Minecraft przyjęty. Nick: **${result.code.nick}**.`
      )
    ],
    flags: MessageFlags.Ephemeral
  });
}

export function linkPanelPayload() {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(LINK_DC_MC_ID).setLabel("Kod z Discorda").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(LINK_MC_DC_ID).setLabel("Kod z Minecraft").setStyle(ButtonStyle.Success)
  );
  return {
    embeds: [
      embed("Klucz — powiąż Discord ↔ Minecraft")
        .setColor(COLOR.gold)
        .setDescription(
          [
            "Tu **nie** ma rangi Gracz — tylko powiązanie kont.",
            "",
            "**Kod z Discorda** — bot da `EF-XXXXXX`, na Minecraft wpisujesz `/klucz EF-XXXXXX`.",
            "**Kod z Minecraft** — w grze wpisujesz `/klucz` (bez kodu), tu wklejasz `MC-XXXXXX`.",
            "",
            "Najpierw weryfikacja na kanale z matmą (ranga Gracz)."
          ].join("\n")
        )
    ],
    components: [row]
  };
}

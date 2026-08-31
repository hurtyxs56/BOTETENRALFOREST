import { COLOR, embed } from "./embeds.js";
import { config } from "../config.js";

/** Kanał #o-serwerze — Easy HC, bez publicznego IP. */
export function serverInfoEmbeds() {
  const name = config.serverName || "Eternal Forest";
  return [
    embed(`O serwerze — Easy HC`)
      .setColor(COLOR.gold)
      .setDescription(
        [
          `**${name}** to **Easy Hardcore**: Minecraft na trudności Easy, zasady hardcore.`,
          "Jedno życie na sezon. Śmierć kończy run — to nie jest survival z respawnem.",
          "Discord jest bazą: ogłoszenia sezonu, tickety, sklep, rekrutacja, czat z gry.",
          "",
          "**Jak zacząć**",
          "1. Przeczytaj regulamin Easy HC.",
          "2. Weryfikacja: cyfra + cyfra → ranga **Gracz**.",
          "3. Kanał **klucz**: powiąż Discord z Minecraft (`/klucz`).",
          "4. Wejdź na świat. Pilnuj życia."
        ].join("\n")
      )
      .addFields(
        { name: "Wersja", value: "Minecraft **1.21.x** (Paper)", inline: true },
        { name: "Tryb", value: "**Easy HC** · jedno życie", inline: true },
        { name: "Rangi", value: "Gracz → VIP → SVIP → MVIP → Elita → Helper+", inline: true },
        {
          name: "Wejście na świat",
          value: "Adres gry **nie jest publiczny**. Po weryfikacji i `/klucz` dostajesz go od ekipy.",
          inline: false
        }
      ),
    embed("Gdzie co jest")
      .setDescription(
        [
          "• **Ogłoszenia** — sezon, reset, zasady śmierci / spectate.",
          "• **Czat-gry** — most Discord ↔ Minecraft.",
          "• **Pomoc** — FAQ Easy HC, potem ticket.",
          "• **Otwórz-ticket** — śmierć, PvP, cheaty, bug, sklep, odwołanie.",
          "• **Sklep / rangi** — kosmetyki. Ranga **nie** daje extra życia.",
          "• **Rekrutacja** — podanie do ekipy."
        ].join("\n")
      )
  ];
}

export function helpFaqEmbeds() {
  return [
    embed("Pomoc — Easy HC")
      .setColor(COLOR.info)
      .setDescription(
        [
          "Zanim otworzysz ticket, przeczytaj to. Umarłeś na HC ≠ błąd serwera.",
          "",
          "**Nie wchodzę na serwer**",
          "Wersja 1.21, weryfikacja, `/klucz`. IP nie leży na ogólnym.",
          "",
          "**Umarłem — wstawcie mnie**",
          "Nie, chyba że padł **bug serwera** (lag kill z winy hosta, duplikat śmierci). Ticket **śmierć / sezon** + czas i screen. Zwykła śmierć z moba, fall, PvP = koniec runu.",
          "",
          "**Ktoś cheatuje / crystal / totem / combat-log**",
          "Ticket z nickiem, czasem i dowodem. Nie pisz tego na ogólnym.",
          "",
          "**Odwołanie od bana**",
          "Temat `odwołanie`. Alt pod ban albo pod śmierć = gorzej.",
          "",
          "**Płatność / ranga nie weszła**",
          "Ticket **sklep** + nick MC. Ranga i tak nie daje drugiego życia.",
          "",
          "Skargi na ekipę: **tylko ticket**, nie ping na VC."
        ].join("\n")
      )
      .addFields({
        name: "Ticket",
        value: "Kanał **otwórz-ticket**: temat Easy HC → okno z opisem i nickiem MC. Głosowo: **poczekalnia**, ekipa wciąga na pomoc #1–#10.",
        inline: false
      })
  ];
}

export function shopGuideEmbeds() {
  return [
    embed("Sklep Easy HC")
      .setColor(COLOR.gold)
      .setDescription(
        [
          "VIP / SVIP / MVIP / Elita / Twórca to kosmetyki i wygoda na Discordzie i w lobby.",
          "**Żadna ranga nie daje extra życia, keep inventory ani totemów.**",
          "",
          "Zakupy: ticket **sklep**. Problem z płatnością → ticket, nie spam.",
          "Chargeback = ban, także na sezon HC."
        ].join("\n")
      ),
    embed("Rangi")
      .setDescription(
        [
          "**Gracz** — po weryfikacji. Wejście na Easy HC, czat, tickety, głosowe.",
          "**VIP / SVIP / MVIP / Elita** — kosmetyki. Nadal jedno życie.",
          "**Twórca / Media / Mini-Media** — twórcy (w grze grupa youtuber = ranga Twórca).",
          "**Budowniczy** — mapy / lobby, nie sędziowie śmierci.",
          "**Helper → Moderator → Technik → Admin → Head Admin → Współwłaściciel → Właściciel** — ekipa.",
          "",
          "Płatna ranga ≠ immunitet i ≠ respawn."
        ].join("\n")
      )
  ];
}

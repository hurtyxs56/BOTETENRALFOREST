import { PermissionFlagsBits, SlashCommandBuilder } from "discord.js";

export function buildCommands() {
  return [
    new SlashCommandBuilder()
      .setName("setup")
      .setDescription("Dopasowuje rangi i kanały (bez duplikatów, bez kasowania serwera)")
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    new SlashCommandBuilder()
      .setName("panel")
      .setDescription("Panel administracji (tylko ekipa)")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    new SlashCommandBuilder().setName("help").setDescription("Lista komend bota Eternal Forest"),
    new SlashCommandBuilder().setName("status").setDescription("Status serwera Minecraft"),
    new SlashCommandBuilder().setName("server").setDescription("Szczegółowe informacje o serwerze"),
    new SlashCommandBuilder().setName("online").setDescription("Lista graczy online"),
    new SlashCommandBuilder()
      .setName("ip")
      .setDescription("Informacja o adresie serwera (ukryty dla graczy)")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    new SlashCommandBuilder().setName("version").setDescription("Wersja Minecraft serwera"),
    new SlashCommandBuilder()
      .setName("link")
      .setDescription("Połącz konto Discord z nickiem Minecraft")
      .addStringOption((o) => o.setName("nick").setDescription("Nick Minecraft").setMinLength(3).setMaxLength(16)),
    new SlashCommandBuilder().setName("unlink").setDescription("Odłącz konto Minecraft od Discord"),
    new SlashCommandBuilder().setName("profile").setDescription("Twój profil i powiązane konto Minecraft"),
    new SlashCommandBuilder()
      .setName("player")
      .setDescription("Statystyki gracza Minecraft")
      .addStringOption((o) => o.setName("nick").setDescription("Nick gracza").setRequired(true).setMaxLength(16)),
    new SlashCommandBuilder()
      .setName("ban")
      .setDescription("Zbanuj użytkownika Discord")
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption((o) => o.setName("user").setDescription("Użytkownik").setRequired(true))
      .addStringOption((o) => o.setName("powod").setDescription("Powód"))
      .addIntegerOption((o) =>
        o.setName("usun_dni").setDescription("Usuń wiadomości z ostatnich N dni (0–7)").setMinValue(0).setMaxValue(7)
      ),
    new SlashCommandBuilder()
      .setName("unban")
      .setDescription("Odbanuj użytkownika Discord")
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addStringOption((o) => o.setName("id").setDescription("ID użytkownika Discord").setRequired(true)),
    new SlashCommandBuilder()
      .setName("kick")
      .setDescription("Wyrzuć użytkownika z serwera Discord")
      .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
      .addUserOption((o) => o.setName("user").setDescription("Użytkownik").setRequired(true))
      .addStringOption((o) => o.setName("powod").setDescription("Powód")),
    new SlashCommandBuilder()
      .setName("timeout")
      .setDescription("Wycisz użytkownika Discord (timeout)")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption((o) => o.setName("user").setDescription("Użytkownik").setRequired(true))
      .addStringOption((o) => o.setName("czas").setDescription("Np. 10m, 1h, 1d").setRequired(true))
      .addStringOption((o) => o.setName("powod").setDescription("Powód")),
    new SlashCommandBuilder()
      .setName("warn")
      .setDescription("Dodaj ostrzeżenie")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption((o) => o.setName("user").setDescription("Użytkownik").setRequired(true))
      .addStringOption((o) => o.setName("powod").setDescription("Powód").setRequired(true)),
    new SlashCommandBuilder()
      .setName("warnings")
      .setDescription("Pokaż ostrzeżenia użytkownika")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption((o) => o.setName("user").setDescription("Użytkownik")),
    new SlashCommandBuilder()
      .setName("clear")
      .setDescription("Usuń ostatnie wiadomości z kanału")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addIntegerOption((o) =>
        o.setName("ilosc").setDescription("Liczba wiadomości (1–100)").setMinValue(1).setMaxValue(100)
      ),
    new SlashCommandBuilder()
      .setName("mc")
      .setDescription("Moderacja Minecraft")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addSubcommand((s) =>
        s
          .setName("ban")
          .setDescription("Zbanuj gracza na Minecraft")
          .addStringOption((o) => o.setName("nick").setDescription("Nick").setRequired(true))
          .addStringOption((o) => o.setName("powod").setDescription("Powód"))
      )
      .addSubcommand((s) =>
        s
          .setName("kick")
          .setDescription("Wyrzuć gracza z Minecraft")
          .addStringOption((o) => o.setName("nick").setDescription("Nick").setRequired(true))
          .addStringOption((o) => o.setName("powod").setDescription("Powód"))
      )
      .addSubcommand((s) =>
        s
          .setName("mute")
          .setDescription("Wycisz gracza na Minecraft")
          .addStringOption((o) => o.setName("nick").setDescription("Nick").setRequired(true))
          .addStringOption((o) => o.setName("czas").setDescription("Np. 10m, 1h"))
          .addStringOption((o) => o.setName("powod").setDescription("Powód"))
      )
      .addSubcommand((s) =>
        s
          .setName("unban")
          .setDescription("Odbanuj gracza Minecraft")
          .addStringOption((o) => o.setName("nick").setDescription("Nick").setRequired(true))
      )
      .addSubcommand((s) =>
        s
          .setName("whitelist")
          .setDescription("Zarządzaj whitelistą")
          .addStringOption((o) => o.setName("nick").setDescription("Nick").setRequired(true))
          .addStringOption((o) =>
            o
              .setName("akcja")
              .setDescription("Dodaj lub usuń")
              .setRequired(true)
              .addChoices({ name: "dodaj", value: "add" }, { name: "usun", value: "remove" })
          )
      ),
    new SlashCommandBuilder()
      .setName("ticket")
      .setDescription("System ticketów")
      .addSubcommand((s) => s.setName("create").setDescription("Utwórz ticket"))
      .addSubcommand((s) => s.setName("close").setDescription("Zamknij ticket w tym kanale")),
    new SlashCommandBuilder()
      .setName("giveaway")
      .setDescription("Konkursy i giveawaye")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addSubcommand((s) =>
        s
          .setName("start")
          .setDescription("Rozpocznij giveaway")
          .addStringOption((o) => o.setName("nagroda").setDescription("Nagroda").setRequired(true))
          .addStringOption((o) => o.setName("czas").setDescription("Czas trwania, np. 1h").setRequired(true))
          .addIntegerOption((o) =>
            o.setName("zwyciezcy").setDescription("Liczba zwycięzców").setMinValue(1).setMaxValue(20)
          )
      ),
    new SlashCommandBuilder()
      .setName("event")
      .setDescription("Wydarzenia serwera")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addSubcommand((s) =>
        s
          .setName("create")
          .setDescription("Utwórz wydarzenie")
          .addStringOption((o) => o.setName("tytul").setDescription("Tytuł").setRequired(true))
          .addStringOption((o) => o.setName("opis").setDescription("Opis").setRequired(true))
          .addStringOption((o) => o.setName("start").setDescription("Data, np. 2026-09-01 18:00").setRequired(true))
          .addStringOption((o) => o.setName("nagroda").setDescription("Nagroda"))
          .addStringOption((o) => o.setName("miejsce").setDescription("Lokalizacja / warp"))
      ),
    new SlashCommandBuilder()
      .setName("leaderboard")
      .setDescription("Ranking graczy")
      .addStringOption((o) =>
        o
          .setName("kategoria")
          .setDescription("Kategoria")
          .addChoices(
            { name: "czas gry", value: "playtime" },
            { name: "kille", value: "kills" },
            { name: "ekonomia", value: "economy" },
            { name: "osiągnięcia", value: "achievements" },
            { name: "aktywność", value: "activity" }
          )
      ),
    new SlashCommandBuilder().setName("shop").setDescription("Produkty ze sklepu"),
    new SlashCommandBuilder().setName("ranks").setDescription("Rangi Minecraft i mapowanie Discord"),
    new SlashCommandBuilder()
      .setName("music")
      .setDescription("Muzyka na kanale głosowym")
      .addSubcommand((s) =>
        s
          .setName("play")
          .setDescription("Odtwórz utwór")
          .addStringOption((o) =>
            o.setName("fraza").setDescription("Tytuł, URL YouTube / SoundCloud albo Spotify").setRequired(true)
          )
      )
      .addSubcommand((s) => s.setName("pause").setDescription("Pauza / wznów"))
      .addSubcommand((s) => s.setName("skip").setDescription("Pomiń utwór"))
      .addSubcommand((s) => s.setName("stop").setDescription("Zatrzymaj i rozłącz"))
      .addSubcommand((s) =>
        s
          .setName("volume")
          .setDescription("Ustaw głośność")
          .addIntegerOption((o) =>
            o.setName("poziom").setDescription("0–100").setRequired(true).setMinValue(0).setMaxValue(100)
          )
      )
      .addSubcommand((s) => s.setName("queue").setDescription("Pokaż kolejkę"))
  ].map((c) => c.toJSON());
}

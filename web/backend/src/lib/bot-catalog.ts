export type BotCommand = {
  name: string;
  usage: string;
  description: string;
  group: string;
  permission: string;
  options: string[];
};

export const BOT_COMMANDS: BotCommand[] = [
  { name: "setup", usage: "/setup", description: "Tworzy kategorie i kanały ticketów, logów, eventów i statusu.", group: "Panel", permission: "Administrator", options: [] },
  { name: "panel", usage: "/panel", description: "Link do panelu administracji. Tylko ekipa.", group: "Panel", permission: "Staff", options: [] },
  { name: "help", usage: "/help", description: "Lista komend dopasowana do Twoich uprawnień.", group: "Panel", permission: "Wszyscy", options: [] },
  { name: "ticket", usage: "/ticket create|close", description: "Otwiera albo zamyka ticket.", group: "Społeczność", permission: "Wszyscy", options: ["create temat:", "close"] },
  { name: "giveaway", usage: "/giveaway start", description: "Start konkursu z nagrodą i czasem trwania.", group: "Społeczność", permission: "Zarządzanie serwerem", options: ["nagroda:", "czas:", "zwyciezcy:"] },
  { name: "event", usage: "/event create", description: "Tworzy wydarzenie i ogłasza je na kanale.", group: "Społeczność", permission: "Zarządzanie serwerem", options: ["tytul:", "opis:", "start:", "nagroda:", "miejsce:"] },
  { name: "shop", usage: "/shop", description: "Katalog produktów ze sklepu.", group: "Społeczność", permission: "Wszyscy", options: [] },
  { name: "ranks", usage: "/ranks", description: "Mapowanie rang Minecraft → role Discord.", group: "Społeczność", permission: "Wszyscy", options: [] },
  { name: "leaderboard", usage: "/leaderboard", description: "Ranking graczy (gdy most Minecraft jest online).", group: "Społeczność", permission: "Wszyscy", options: ["kategoria:"] },
  { name: "ban", usage: "/ban", description: "Banuje użytkownika Discord.", group: "Moderacja", permission: "Banowanie", options: ["user:", "powod:", "usun_dni:"] },
  { name: "unban", usage: "/unban", description: "Zdejmuje bana Discord.", group: "Moderacja", permission: "Banowanie", options: ["id:"] },
  { name: "kick", usage: "/kick", description: "Wyrzuca użytkownika z gildii.", group: "Moderacja", permission: "Wyrzucanie", options: ["user:", "powod:"] },
  { name: "timeout", usage: "/timeout", description: "Nakłada timeout Discord.", group: "Moderacja", permission: "Moderacja", options: ["user:", "czas:", "powod:"] },
  { name: "warn", usage: "/warn", description: "Dodaje ostrzeżenie do logów.", group: "Moderacja", permission: "Moderacja", options: ["user:", "powod:"] },
  { name: "warnings", usage: "/warnings", description: "Historia ostrzeżeń.", group: "Moderacja", permission: "Moderacja", options: ["user:"] },
  { name: "clear", usage: "/clear", description: "Usuwa ostatnie wiadomości z kanału.", group: "Moderacja", permission: "Zarządzanie wiadomościami", options: ["ilosc:"] },
  { name: "status", usage: "/status", description: "Status mostu Minecraft i liczba online.", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "server", usage: "/server", description: "Szczegóły serwera (TPS, RAM, wersja).", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "online", usage: "/online", description: "Lista graczy online.", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "ip", usage: "/ip", description: "Adres IP serwera.", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "version", usage: "/version", description: "Wersja Minecraft.", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "link", usage: "/link", description: "Generuje kod połączenia Discord ↔ Minecraft.", group: "Minecraft", permission: "Wszyscy", options: ["nick:"] },
  { name: "unlink", usage: "/unlink", description: "Rozłącza konta.", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "profile", usage: "/profile", description: "Twój profil i powiązane konto.", group: "Minecraft", permission: "Wszyscy", options: [] },
  { name: "player", usage: "/player", description: "Statystyki gracza Minecraft.", group: "Minecraft", permission: "Wszyscy", options: ["nick:"] },
  { name: "mc", usage: "/mc ban|kick|mute|unban|whitelist", description: "Moderacja po stronie gry.", group: "Minecraft", permission: "Moderacja", options: ["nick:", "powod:", "czas:", "akcja:"] },
  { name: "music", usage: "/music play|pause|skip|stop|volume|queue", description: "YouTube albo Spotify (link / playlista). Dźwięk idzie z YouTube — Spotify API nie oddaje streamu.", group: "Muzyka", permission: "Wszyscy", options: ["fraza:", "poziom:"] }
];

export const AUTOMOD_LABELS: Record<string, string> = {
  spam: "Spam",
  flood: "Flood",
  ads: "Reklamy",
  discordInvites: "Zaproszenia Discord",
  links: "Linki",
  caps: "CAPS",
  badWords: "Wulgaryzmy",
  mentionSpam: "Spam pingów"
};

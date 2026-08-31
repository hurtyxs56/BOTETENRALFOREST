# ŁOWCA

Plugin Paper **1.21.6** dla serwera Eternal Forest: duele, nagrody za zabicie (bounty) i kaucja za kille. Menu otwiera się komendą `/lowca` albo kliknięciem NPC z **ZNPCs**.

Cała obsługa odbywa się w Minecraftcie. Discord służy wyłącznie do paragonów i logów transakcji.

---

## 1. Instalacja

1. Serwer **Paper 1.21.6** (Java 21).
2. Wgraj `Lowca-1.0.0.jar` do folderu `plugins/`.
3. Zalecane (miękkie zależności):
   - **Vault** + plugin ekonomii (EssentialsX, CMI, EconomyShopGUI itd.)
   - **ZNPCs** lub **ZNPCsPlus** — NPC Łowcy
   - **PlaceholderAPI** — placeholdery `%lowca_*%`
4. Zrestartuj serwer.
5. Skonfiguruj `plugins/Lowca/config.yml`.
6. `/lowca reload` po zmianach (baza wymaga restartu przy zmianie SQLite/MySQL).

Kompilacja ze źródeł:

```bash
cd lowca
mvn -q package
```

Gotowy JAR: `lowca/target/Lowca-1.0.0.jar`.

ZNPCs **nie jest wymagane**. Bez niego plugin startuje, a w konsoli pojawia się:

```text
[ŁOWCA] ZNPCs nie zostało znalezione. Integracja NPC została wyłączona.
```

Po doinstalowaniu ZNPCs wystarczy restart serwera — integracja wykryje się sama.

---

## 2. Vault

1. Zainstaluj [Vault](https://www.spigotmc.org/resources/vault.34315/).
2. Zainstaluj plugin ekonomii obsługujący Vault.
3. W `config.yml` zostaw:

```yaml
economy:
  enabled: true
```

Bez Vaulta plugin działa, ale duele, bounty i kaucja nie pobierają pieniędzy.

---

## 3. Discord Webhook (paragony)

1. Discord → Ustawienia kanału → Integracje → Webhooks → Nowy webhook.
2. Skopiuj URL (nie wklejaj go do kodu — tylko do `config.yml`).
3. Ustaw:

```yaml
discord:
  enabled: true
  webhook: "https://discord.com/api/webhooks/...."
  channel-name: "paragony"
```

Każda płatność (kaucja, stawka/wygrana duelu, bounty) generuje paragon z numerem `#000012` i wysyła embed na kanał.

---

## 4. NPC Łowcy (ZNPCs)

Nie twórz własnych entity. ZNPCs jest warstwą NPC.

```text
/znpcs create Lowca
/lowca setnpc
```

Po `/lowca setnpc` administrator klika dowolnego NPC ZNPCs. Plugin zapisuje jego ID:

```yaml
npc:
  enabled: true
  plugin: ZNPCs
  integration:
    znpcs: true
  hunter-npcs:
    - 15
    - 27
  open-menu-on:
    left-click: true
    right-click: true
```

Lewy i prawy klik otwierają to samo Menu Łowcy. Zdarzenie ZNPCs jest anulowane, żeby nie odpalać kolidujących komend NPC.

Przydatne:

```text
/lowca setnpc list
/lowca setnpc remove 15
/lowca setnpc clear
```

`npc.integration.znpcs: false` wyłącza integrację mimo zainstalowanego ZNPCs.

---

## 5. Komendy

| Komenda | Opis |
|---|---|
| `/lowca` | Menu Łowcy (Duele / Bounty / Kaucja) |
| `/lowca help` | Lista komend |
| `/lowca stats [gracz]` | Statystyki |
| `/lowca reload` | Przeładowanie konfiguracji |
| `/lowca setnpc` | Tryb przypisywania NPC |
| `/lowca setnpc list\|remove\|clear` | Zarządzanie listą NPC |
| `/lowca givebounty <gracz> <kwota>` | Admin: dodaj bounty bez pobierania kasy |
| `/lowca removebounty <gracz>` | Usuń najstarszą nagrodę (zwrot) |
| `/lowca clearbounty <gracz>` | Wyczyść wszystkie nagrody (zwrot) |
| `/lowca setprice <cena>` | Cena kaucji za 1 kill |
| `/lowca receipt <numer>` | Podgląd paragonu |
| `/duel` | GUI wyboru przeciwnika |
| `/duel <gracz>` | GUI stawki i zaproszenie |
| `/duel accept <gracz>` | Akceptacja |
| `/duel deny <gracz>` | Odrzucenie |
| `/duel cancel` | Anulowanie zaproszenia |
| `/bounty` | GUI bounty |
| `/bounty <gracz> <kwota>` | Wystaw nagrodę z czatu |

Ukryte (przycisk w czacie): `/lowca kaucja pay 1`

---

## 6. Permisje

| Permisja | Domyślnie | Opis |
|---|---|---|
| `lowca.use` | true | Menu Łowcy |
| `lowca.duel` | true | Pojedynki |
| `lowca.bounty` | true | Wystawianie nagród |
| `lowca.kaucja` | true | Opłacanie kili |
| `lowca.npc` | op | `/lowca setnpc` |
| `lowca.admin` | op | Wszystko powyżej + reload, stats innych, paragony, ceny |

`lowca.admin` automatycznie obejmuje konfigurację NPC.

---

## 7. GUI (przykład)

Główne menu (`gui.hunter` w `config.yml`):

```text
┌─────────────────────────┐
│       🏹 ŁOWCA          │
│                         │
│   ⚔️       💰      ☠️   │
│  DUELE    BOUNTY    KILE │
│                         │
│       ❌ ZAMKNIJ         │
└─────────────────────────┘
```

Sloty, materiały, nazwy i lore są w `config.yml`:

```yaml
gui:
  hunter:
    title: "&6🏹 ŁOWCA"
    size: 27
    items:
      duels:
        slot: 11
        material: DIAMOND_SWORD
        name: "&b⚔️ DUELE"
        action: duels
      bounty:
        slot: 13
        material: GOLD_INGOT
        name: "&6💰 NAGRODY ZA ZABICIE"
        action: bounty
      kaucja:
        slot: 15
        material: WITHER_SKELETON_SKULL
        name: "&c☠️ KAUCJA ZA KILE"
        action: kaucja
      close:
        slot: 22
        material: BARRIER
        name: "&c❌ ZAMKNIJ"
        action: close
```

---

## 8. Baza danych

Domyślnie **SQLite** (`plugins/Lowca/lowca.db`). Opcjonalnie MySQL/MariaDB:

```yaml
database:
  type: mysql
  mysql:
    host: 127.0.0.1
    port: 3306
    database: lowca
    username: lowca
    password: "..."
```

Tabele: `bounty`, `bounty_history`, `duels`, `duel_escrow`, `kill_bails`, `kill_events`, `receipts`, `transactions`, `player_stats`, `meta`.

Pełny schemat: `src/main/resources/schema.sql`.

Po restarcie w trakcie duelu escrow wraca na konta graczy. Bounty i kille nie giną.

---

## 9. PlaceholderAPI

| Placeholder | Znaczenie |
|---|---|
| `%lowca_unpaid_kills%` | Nieopłacone kille |
| `%lowca_bounty%` | Pula nagród na graczu |
| `%lowca_duels_won%` / `%lowca_duels_lost%` | Duele |
| `%lowca_kills%` / `%lowca_kills_paid%` | Kille |
| `%lowca_bounties_placed%` / `%lowca_bounties_claimed%` | Bounty |
| `%lowca_money_spent%` / `%lowca_money_earned%` | Kasa |

---

## 10. Architektura

```text
Lowca
├── commands        /lowca /duel /bounty
├── gui             Menu i ochrona kliknięć
├── duel            Zaproszenia, escrow, arena
├── bounty          Nagrody i wypłaty
├── killbail        Kaucja + przycisk w czacie
├── economy         Vault (opcjonalny)
├── discord         Webhook paragonów
├── database        SQLite / MySQL
├── receipts        Numeracja paragonów
├── listeners       Bezpieczeństwo sesji
├── npc             Abstrakcja pod przyszłe Citizens
├── integrations/znpcs
│   ├── ZNPCsHook.java
│   ├── ZNPCsListener.java
│   └── ZNPCsManager.java
└── utils
```

Logika ekonomii, dueli i kaucji nie zależy od ZNPCs. Kolejną warstwę NPC (np. Citizens) dodaje się jako nową `NpcIntegration`.

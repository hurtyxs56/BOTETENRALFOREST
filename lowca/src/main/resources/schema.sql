-- ŁOWCA — schemat bazy danych (SQLite)
-- MySQL: INTEGER PRIMARY KEY AUTOINCREMENT -> BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY
--         REAL -> DECIMAL(16,2)

CREATE TABLE IF NOT EXISTS bounty (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    target_uuid   TEXT NOT NULL,
    target_name   TEXT NOT NULL,
    placer_uuid   TEXT NOT NULL,
    placer_name   TEXT NOT NULL,
    amount        REAL NOT NULL,
    created_at    INTEGER NOT NULL,
    expires_at    INTEGER,
    active        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bounty_history (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    bounty_id     INTEGER,
    target_uuid   TEXT,
    target_name   TEXT,
    placer_uuid   TEXT,
    placer_name   TEXT,
    killer_uuid   TEXT,
    killer_name   TEXT,
    amount        REAL,
    claimed_at    INTEGER
);

CREATE TABLE IF NOT EXISTS duels (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    player1_uuid  TEXT,
    player1_name  TEXT,
    player2_uuid  TEXT,
    player2_name  TEXT,
    stake         REAL,
    winner_uuid   TEXT,
    winner_name   TEXT,
    started_at    INTEGER,
    ended_at      INTEGER,
    status        TEXT
);

CREATE TABLE IF NOT EXISTS duel_escrow (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    duel_id       INTEGER NOT NULL,
    player_uuid   TEXT NOT NULL,
    amount        REAL NOT NULL,
    released      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kill_bails (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    player_uuid   TEXT NOT NULL UNIQUE,
    player_name   TEXT NOT NULL,
    unpaid        INTEGER NOT NULL DEFAULT 0,
    paid_total    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kill_events (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    killer_uuid   TEXT,
    killer_name   TEXT,
    victim_uuid   TEXT,
    victim_name   TEXT,
    paid          INTEGER NOT NULL DEFAULT 0,
    created_at    INTEGER
);

CREATE TABLE IF NOT EXISTS receipts (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_number  INTEGER NOT NULL UNIQUE,
    player_uuid     TEXT,
    player_name     TEXT,
    service         TEXT,
    quantity        INTEGER,
    unit_price      REAL,
    total           REAL,
    payment_method  TEXT,
    created_at      INTEGER
);

CREATE TABLE IF NOT EXISTS transactions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    player_uuid   TEXT,
    player_name   TEXT,
    type          TEXT,
    amount        REAL,
    reason        TEXT,
    created_at    INTEGER
);

CREATE TABLE IF NOT EXISTS player_stats (
    player_uuid       TEXT PRIMARY KEY,
    player_name       TEXT,
    duels_won         INTEGER NOT NULL DEFAULT 0,
    duels_lost        INTEGER NOT NULL DEFAULT 0,
    bounties_placed   INTEGER NOT NULL DEFAULT 0,
    bounties_claimed  INTEGER NOT NULL DEFAULT 0,
    kills             INTEGER NOT NULL DEFAULT 0,
    kills_paid        INTEGER NOT NULL DEFAULT 0,
    money_spent       REAL NOT NULL DEFAULT 0,
    money_earned      REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
);

CREATE INDEX IF NOT EXISTS idx_bounty_target ON bounty(target_uuid, active);
CREATE INDEX IF NOT EXISTS idx_bounty_placer ON bounty(placer_uuid, active);
CREATE INDEX IF NOT EXISTS idx_escrow_duel ON duel_escrow(duel_id, released);
CREATE INDEX IF NOT EXISTS idx_kill_events_killer ON kill_events(killer_uuid, paid);

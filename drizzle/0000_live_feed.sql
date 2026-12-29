CREATE TABLE IF NOT EXISTS live_connection (
 uid TEXT PRIMARY KEY NOT NULL,
 odds_key TEXT,
 cards_key TEXT,
 day TEXT NOT NULL DEFAULT '',
 used INTEGER NOT NULL DEFAULT 0,
 last_attempt INTEGER NOT NULL DEFAULT 0,
 fetched_at INTEGER NOT NULL DEFAULT 0,
 odds_json TEXT,
 remaining INTEGER,
 cards_at INTEGER NOT NULL DEFAULT 0,
 cards_attempt INTEGER NOT NULL DEFAULT 0,
 cards_json TEXT
);

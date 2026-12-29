CREATE TABLE IF NOT EXISTS formfav_connection (
 uid TEXT PRIMARY KEY NOT NULL,
 api_key TEXT NOT NULL,
 day TEXT NOT NULL DEFAULT '',
 used INTEGER NOT NULL DEFAULT 0,
 last_attempt INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS formfav_cache (
 uid TEXT NOT NULL,
 cache_key TEXT NOT NULL,
 fetched_at INTEGER NOT NULL,
 payload TEXT NOT NULL,
 PRIMARY KEY(uid, cache_key)
);

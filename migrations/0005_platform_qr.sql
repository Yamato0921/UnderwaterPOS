ALTER TABLE accounts ADD COLUMN is_superadmin INTEGER NOT NULL DEFAULT 0 CHECK(is_superadmin IN (0,1));

CREATE TABLE IF NOT EXISTS table_qr_codes (
 id INTEGER PRIMARY KEY,
 shop INTEGER NOT NULL,
 place TEXT NOT NULL,
 public_token TEXT NOT NULL UNIQUE,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_at INTEGER NOT NULL,
 rotated_at INTEGER,
 created_by INTEGER REFERENCES accounts(id),
 UNIQUE(shop, place)
);
CREATE INDEX IF NOT EXISTS table_qr_by_shop ON table_qr_codes(shop, active);

CREATE TABLE IF NOT EXISTS qr_order_sessions (
 tracking_token TEXT PRIMARY KEY,
 shop INTEGER NOT NULL,
 place TEXT NOT NULL,
 order_id TEXT NOT NULL,
 customer_session TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS qr_sessions_by_order ON qr_order_sessions(shop, order_id);

CREATE TABLE IF NOT EXISTS idempotency_keys (
 scope TEXT NOT NULL,
 key_hash TEXT NOT NULL,
 response_json TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 PRIMARY KEY(scope, key_hash)
);

CREATE TABLE IF NOT EXISTS platform_settings (
 key TEXT PRIMARY KEY,
 value TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 updated_by TEXT
);

CREATE TABLE IF NOT EXISTS incidents (
 id INTEGER PRIMARY KEY,
 at INTEGER NOT NULL,
 level TEXT NOT NULL DEFAULT 'error',
 source TEXT NOT NULL,
 message TEXT NOT NULL,
 detail TEXT,
 resolved INTEGER NOT NULL DEFAULT 0 CHECK(resolved IN (0,1)),
 resolved_at INTEGER,
 resolved_by TEXT
);

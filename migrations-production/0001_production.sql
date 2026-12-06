-- Append-only history. No migration deletes or overwrites customer records.
CREATE TABLE IF NOT EXISTS snapshots (
 owner TEXT NOT NULL,
 version INTEGER NOT NULL CHECK(version > 0),
 request_id TEXT NOT NULL,
 digest TEXT NOT NULL,
 payload TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(owner, version),
 UNIQUE(owner, request_id)
);

CREATE TABLE IF NOT EXISTS environment_info (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 environment TEXT NOT NULL CHECK(environment='production')
);
INSERT OR IGNORE INTO environment_info(singleton,environment) VALUES(1,'production');

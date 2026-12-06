-- Invite secrets are never stored: only SHA-256 hashes. No customer data is deleted.
CREATE TABLE IF NOT EXISTS invitation_slot (
 slot INTEGER PRIMARY KEY CHECK(slot=1),
 token_hash TEXT NOT NULL CHECK(length(token_hash)=64),
 generation INTEGER NOT NULL CHECK(generation>0),
 issued_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>issued_at),
 revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS customer_registration (
 slot INTEGER PRIMARY KEY CHECK(slot=1),
 project_id TEXT NOT NULL,
 uid TEXT NOT NULL,
 email TEXT NOT NULL,
 invitation_hash TEXT NOT NULL,
 registered_at INTEGER NOT NULL
);

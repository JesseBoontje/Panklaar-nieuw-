-- B7: de Claude-koppeling (MCP). Welke koppelingen er zijn en of ze ontkoppeld zijn.
-- De toegangsbewijzen zelf staan (als hash) in KV (OAUTH_KV) bij de OAuth-bibliotheek. KV kan tot een minuut
-- achterlopen; daarom staan de koppelingen en "ontkoppeld" hier, zodat ontkoppelen meteen werkt.
-- 0007 blijft vrij voor de koppeling met Frits (B5). Alleen toevoegen.
CREATE TABLE koppelingen (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  household_id TEXT NOT NULL REFERENCES households(id),
  client_id TEXT NOT NULL,
  app TEXT NOT NULL,
  scope TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE INDEX koppelingen_user ON koppelingen(user_id, created_at);

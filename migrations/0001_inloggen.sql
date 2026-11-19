-- P1: huis, mensen, inloggen (Face ID en code per mail), koppellinks en uitnodigingen.
-- Overgenomen uit Frits (gekopieerd, niet gedeeld). Tijden zijn milliseconden sinds 1970 (Date.now()).

CREATE TABLE households (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Europe/Amsterdam',
  -- Hoe laat jullie meestal eten, als HH:MM. Voor "begin om" in de kookstand (later).
  eat_time TEXT NOT NULL DEFAULT '18:30',
  created_at INTEGER NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id),
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
  created_at INTEGER NOT NULL,
  -- Uit het huis gehaald door de eigenaar: kan nergens meer bij.
  removed_at INTEGER
);
CREATE INDEX users_household ON users(household_id);

-- Alleen de hash van het sessietoken wordt bewaard, nooit het token zelf.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Face ID / toegangssleutels. id = credential-id (base64url), public_key = base64url.
CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  device TEXT,
  backed_up INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_used INTEGER
);
CREATE INDEX passkeys_user ON passkeys(user_id);

-- Eenmalige uitdagingen voor inrichten, Face ID toevoegen en inloggen. Vijf minuten geldig.
CREATE TABLE challenges (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('setup', 'register', 'login')),
  user_id TEXT,
  challenge TEXT NOT NULL,
  rp_id TEXT NOT NULL,
  origin TEXT NOT NULL,
  data TEXT,
  expires_at INTEGER NOT NULL
);

-- Koppellinks: eenmalig inloggen op een nieuw apparaat, 15 minuten geldig. Alleen de hash wordt bewaard.
CREATE TABLE login_links (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX login_links_user ON login_links(user_id);

-- Inloggen met een code per mail, en een mailadres bevestigen. Alleen de hash; 10 minuten, hooguit 5 pogingen.
CREATE TABLE mail_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'confirm')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX mail_codes_user ON mail_codes(user_id);

-- Een huisgenoot uitnodigen: een link die 7 dagen en één keer werkt. Alleen de hash wordt bewaard.
CREATE TABLE invites (
  token_hash TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  used_by TEXT REFERENCES users(id)
);
CREATE INDEX invites_household ON invites(household_id);

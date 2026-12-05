-- B2: recepten van het huis. Ingrediënten en stappen staan als JSON-lijst in het recept zelf,
-- zodat een recept altijd in één keer (en met één revisie) wordt opgeslagen.
-- Wissen is een vinkje (deleted_at), zodat Terug kan.
CREATE TABLE recipes (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id),
  owner_id TEXT NOT NULL REFERENCES users(id),
  -- 'house': het hele huis ziet en bewerkt het; 'private': alleen de eigenaar.
  visibility TEXT NOT NULL DEFAULT 'house' CHECK (visibility IN ('house', 'private')),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('ontbijt', 'lunch', 'lunch to go', 'diner', 'bijgerecht', 'zoet')),
  minutes INTEGER,
  servings INTEGER NOT NULL DEFAULT 2,
  level TEXT NOT NULL DEFAULT 'makkelijk' CHECK (level IN ('makkelijk', 'gemiddeld', 'uitdagend')),
  note TEXT,
  ingredients TEXT NOT NULL DEFAULT '[]',
  steps TEXT NOT NULL DEFAULT '[]',
  photo_key TEXT,
  source TEXT NOT NULL DEFAULT 'typen',
  revision INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT REFERENCES users(id),
  deleted_at INTEGER
);
CREATE INDEX recipes_household ON recipes(household_id, deleted_at);

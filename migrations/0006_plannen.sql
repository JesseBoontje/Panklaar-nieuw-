-- B4c: weekplanner, voorraad en boodschappenlijst van het huis.
CREATE TABLE plan (
  household_id TEXT NOT NULL REFERENCES households(id),
  day TEXT NOT NULL,
  recipe_id TEXT NOT NULL REFERENCES recipes(id),
  cook_id TEXT REFERENCES users(id),
  servings INTEGER NOT NULL DEFAULT 2,
  updated_at INTEGER NOT NULL,
  -- Wanneer deze dag naar de boodschappen ging (dan niet nog een keer).
  sent_at INTEGER,
  PRIMARY KEY (household_id, day)
);

CREATE TABLE pantry (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id),
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX pantry_household ON pantry(household_id);

CREATE TABLE shopping (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id),
  text TEXT NOT NULL,
  dish TEXT NOT NULL DEFAULT '',
  done_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX shopping_household ON shopping(household_id, done_at);

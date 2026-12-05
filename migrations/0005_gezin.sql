-- B4b: gezinsleden met situaties (zwanger, peuter ...) en allergieen. Alleen voor het eigen huis, nooit naar Frits.
CREATE TABLE members (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id),
  name TEXT NOT NULL,
  stages TEXT NOT NULL DEFAULT '[]',
  allergies TEXT NOT NULL DEFAULT '[]',
  allergy_text TEXT NOT NULL DEFAULT '',
  eats INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX members_household ON members(household_id, deleted_at);

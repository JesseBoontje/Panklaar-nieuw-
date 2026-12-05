-- B3b: timers die afgaan als de telefoon op slot is (wekker op de server + web-push).
CREATE TABLE timers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  household_id TEXT NOT NULL REFERENCES households(id),
  label TEXT NOT NULL,
  end_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  stopped_at INTEGER,
  sent_at INTEGER
);
CREATE INDEX timers_user ON timers(user_id, stopped_at);

-- Per apparaat waar iemand meldingen aanzette. Alleen de push-dienst van Apple, Google, Mozilla of Microsoft.
CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX push_user ON push_subscriptions(user_id);

-- Vaste instellingen van de server, zoals het sleutelpaar voor meldingen (door de server zelf gemaakt).
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

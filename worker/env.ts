export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Foto's bij recepten (R2, niet openbaar). */
  FOTOS?: R2Bucket;
  /** Wekkers voor timers (Durable Object). */
  WEKKER?: DurableObjectNamespace<import("./wekker.ts").TimerWekker>;
  /** Beperkt hoe vaak iemand per minuut mag proberen in te loggen. */
  RATE?: RateLimit;
  /** Mail versturen (inlogcodes). Op het gratis plan alleen naar bevestigde adressen. */
  MAIL?: SendEmail;
  /** Afzender van de mails, panklaar@djez.app. */
  MAIL_VAN?: string;
  /** Geheime welkomstcode waarmee de eerste gebruiker Panklaar inricht. Alleen als geheim instellen. */
  SETUP_TOKEN?: string;
  /** Sleutel voor Claude (Anthropic). Alleen als geheim instellen. */
  ANTHROPIC_API_KEY?: string;
  /** Model voor de AI; standaard claude-sonnet-5-5. */
  AI_MODEL?: string;
  /** Opslag van de Claude-koppeling (OAuth: apps, toegangsbewijzen als hash, korte koppelverzoeken). */
  OAUTH_KV?: KVNamespace;
  /** Maandbudget voor AI per huis in dollar; standaard 5. */
  AI_BUDGET_DOLLAR?: string;
}

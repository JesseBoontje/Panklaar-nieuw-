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
}

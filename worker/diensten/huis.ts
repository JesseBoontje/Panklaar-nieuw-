// Het huis: wie er woont, huisgenoten uitnodigen en iemand uit het huis halen.

import type { Huisgenoot, Uitnodiging, UitnodigingInfo } from "../../shared/api.ts";
import { randomToken, sha256Hex } from "../crypto.ts";
import type { Env } from "../env.ts";
import { HttpError } from "../http.ts";
import type { Wie } from "../session.ts";
import { eisEigenaarVanHuis } from "./toegang.ts";

export const UITNODIGING_MS = 7 * 86_400_000;
const MAX_OPEN_UITNODIGINGEN = 5;

/** Iedereen in het huis van deze gebruiker. */
export async function leesHuisgenoten(env: Env, wie: Wie): Promise<Huisgenoot[]> {
  const { results } = await env.DB.prepare(
    "SELECT id, name, role FROM users WHERE household_id = ? AND removed_at IS NULL ORDER BY role = 'member', created_at",
  )
    .bind(wie.huis)
    .all<{ id: string; name: string; role: "owner" | "member" }>();
  return results.map((r) => ({
    id: r.id,
    naam: r.name,
    rol: r.role === "owner" ? "eigenaar" : "lid",
    ikZelf: r.id === wie.id,
  }));
}

/** Een uitnodigingslink voor een nieuwe huisgenoot. Alleen de eigenaar van het huis mag dat. */
export async function maakUitnodiging(env: Env, wie: Wie, origin: string, nu = Date.now()): Promise<Uitnodiging> {
  eisEigenaarVanHuis(wie, "iemand uitnodigen");
  const open = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM invites WHERE household_id = ? AND used_at IS NULL AND expires_at > ?",
  )
    .bind(wie.huis, nu)
    .first<{ n: number }>();
  if ((open?.n ?? 0) >= MAX_OPEN_UITNODIGINGEN) {
    throw new HttpError(429, "Er staan al vijf uitnodigingen open. Wacht tot die gebruikt of verlopen zijn.");
  }
  const token = randomToken(32);
  await env.DB.prepare(
    "INSERT INTO invites (token_hash, household_id, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(await sha256Hex(token), wie.huis, wie.id, nu, nu + UITNODIGING_MS)
    .run();
  return { link: `${origin}/#uitnodiging=${token}`, verloopt: nu + UITNODIGING_MS };
}

export interface OpenUitnodiging extends UitnodigingInfo {
  tokenHash: string;
  huisId: string;
}

/** Zoekt een uitnodiging die nog werkt. Anders 410, met dezelfde tekst voor verlopen, gebruikt en onbekend. */
export async function zoekUitnodiging(env: Env, code: string, nu = Date.now()): Promise<OpenUitnodiging> {
  const tokenHash = await sha256Hex(code);
  const rij = await env.DB.prepare(
    `SELECT i.household_id, h.name AS huis, u.name AS van FROM invites i
       JOIN households h ON h.id = i.household_id
       JOIN users u ON u.id = i.created_by
      WHERE i.token_hash = ? AND i.used_at IS NULL AND i.expires_at > ?`,
  )
    .bind(tokenHash, nu)
    .first<{ household_id: string; huis: string; van: string }>();
  if (!rij) throw new HttpError(410, "Deze uitnodiging is verlopen of al gebruikt. Vraag een nieuwe.");
  return { tokenHash, huisId: rij.household_id, huis: rij.huis, van: rij.van };
}

/**
 * De eigenaar haalt iemand uit het huis. Dit kan niet terug (de app vraagt het daarom eerst).
 * Hij kan meteen nergens meer bij: sessies, Face ID, koppellinks en inlogcodes gaan weg, en elke inlog kijkt naar removed_at.
 * Zijn mailadres komt vrij, zodat hij later opnieuw uitgenodigd kan worden.
 * Iemand uit een ander huis, of iemand die er al niet meer is: 404. Jezelf verwijderen kan niet.
 */
export async function verwijderHuisgenoot(env: Env, wie: Wie, id: unknown, nu = Date.now()): Promise<void> {
  eisEigenaarVanHuis(wie, "iemand verwijderen");
  if (typeof id !== "string" || !id) throw new HttpError(404, "Deze huisgenoot bestaat niet (meer).");
  if (id === wie.id) throw new HttpError(400, "Jezelf kun je niet uit het huis halen.");
  const rij = await env.DB.prepare("SELECT id FROM users WHERE id = ? AND household_id = ? AND removed_at IS NULL")
    .bind(id, wie.huis)
    .first<{ id: string }>();
  if (!rij) throw new HttpError(404, "Deze huisgenoot bestaat niet (meer).");
  await env.DB.batch([
    // Eerst de vlag: vanaf hier weigert elke inlog.
    env.DB.prepare("UPDATE users SET removed_at = ?, email = NULL WHERE id = ? AND household_id = ?").bind(nu, id, wie.huis),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM passkeys WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM login_links WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM mail_codes WHERE user_id = ?").bind(id),
  ]);
}

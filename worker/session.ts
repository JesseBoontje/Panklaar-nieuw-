import type { Ik } from "../shared/api.ts";
import { randomToken, sha256Hex } from "./crypto.ts";
import type { Env } from "./env.ts";
import { getCookie, HttpError, SESSION_COOKIE } from "./http.ts";

const DAY = 86_400_000;
export const SESSION_DAYS = 90;
export const SESSION_SECONDS = SESSION_DAYS * 86_400;

/** Wie er iets doet, zoals de dienstenlaag het nodig heeft: gebruiker, huis en de tijdzone van het huis. */
export interface Wie {
  id: string;
  naam: string;
  huis: string;
  rol: "owner" | "member";
  tijdzone: string;
}

export interface Auth {
  ik: Ik;
  wie: Wie;
  token: string;
  tokenHash: string;
  /** Sessie is verlengd: stuur het koekje opnieuw mee. */
  refreshed: boolean;
}

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  role: "owner" | "member";
  household_name: string;
}

interface WieRow extends UserRow {
  household_id: string;
  timezone: string;
}

function toWie(row: WieRow): Wie {
  return { id: row.id, naam: row.name, huis: row.household_id, rol: row.role, tijdzone: row.timezone };
}

export function toIk(row: UserRow): Ik {
  return {
    id: row.id,
    naam: row.name,
    rol: row.role === "owner" ? "eigenaar" : "lid",
    huis: row.household_name,
    email: row.email,
  };
}

export async function loadIk(env: Env, userId: string): Promise<Ik | null> {
  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.role, h.name AS household_name
       FROM users u JOIN households h ON h.id = u.household_id
      WHERE u.id = ? AND u.removed_at IS NULL`,
  )
    .bind(userId)
    .first<UserRow>();
  return row ? toIk(row) : null;
}

/** Een nieuw sessietoken. Het token gaat in het koekje; de database krijgt alleen de hash. */
export async function newSessionToken(): Promise<{ token: string; tokenHash: string }> {
  const token = randomToken(32);
  return { token, tokenHash: await sha256Hex(token) };
}

/** Sessie aanmaken, alleen als de gebruiker bestaat. Bruikbaar in een batch. */
export function insertSession(env: Env, tokenHash: string, userId: string, now: number): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen)
     SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND removed_at IS NULL)`,
  ).bind(tokenHash, userId, now, now + SESSION_DAYS * DAY, now, userId);
}

export async function createSession(env: Env, userId: string): Promise<string> {
  const { token, tokenHash } = await newSessionToken();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    insertSession(env, tokenHash, userId, now),
  ]);
  return token;
}

interface SessionRow extends WieRow {
  expires_at: number;
  last_seen: number;
}

/**
 * Verzoeken die de server zelf maakt namens een gekoppelde app (Claude, B7). Alleen server-code zet hier iets in;
 * zo lopen die verzoeken door precies dezelfde controles als de app (rechten, invoer, rem).
 */
const namensKoppeling = new WeakMap<Request, Auth>();

export function alsGebruiker(request: Request, ik: Ik, wie: Wie): Request {
  namensKoppeling.set(request, { ik, wie, token: "", tokenHash: "", refreshed: false });
  return request;
}

export async function currentUser(env: Env, request: Request): Promise<Auth | null> {
  const intern = namensKoppeling.get(request);
  if (intern) return intern;
  const token = getCookie(request, SESSION_COOKIE);
  if (!token || token.length > 100) return null;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const row = await env.DB.prepare(
    `SELECT s.expires_at, s.last_seen, u.id, u.name, u.email, u.role, u.household_id,
            h.name AS household_name, h.timezone
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN households h ON h.id = u.household_id
      WHERE s.token_hash = ? AND u.removed_at IS NULL`,
  )
    .bind(tokenHash)
    .first<SessionRow>();
  if (!row || row.expires_at <= now) return null;

  // Wie Panklaar gebruikt, blijft ingelogd: na een dag wordt de sessie weer 90 dagen geldig.
  let refreshed = false;
  if (now - row.last_seen > DAY) {
    await env.DB.prepare("UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?")
      .bind(now, now + SESSION_DAYS * DAY, tokenHash)
      .run();
    refreshed = true;
  }
  return { ik: toIk(row), wie: toWie(row), token, tokenHash, refreshed };
}

/** Wie iemand is, op zijn gebruikers-id (voor de Claude-koppeling, waar geen sessiekoekje is). */
export async function laadWie(env: Env, userId: string): Promise<Wie | null> {
  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.role, u.household_id, h.name AS household_name, h.timezone
       FROM users u JOIN households h ON h.id = u.household_id
      WHERE u.id = ? AND u.removed_at IS NULL`,
  )
    .bind(userId)
    .first<SessionRow>();
  return row ? toWie(row) : null;
}

export async function requireUser(env: Env, request: Request): Promise<Auth> {
  const auth = await currentUser(env, request);
  if (!auth) throw new HttpError(401, "Log eerst in.");
  return auth;
}

export async function endSession(env: Env, tokenHash: string): Promise<void> {
  await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}

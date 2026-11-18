// De API van Panklaar. P1: inrichten, inloggen (Face ID en code per mail), koppelen, het huis.
// Overgenomen uit Frits (gekopieerd en aangepast, geen gedeelde code).
import type {
  Huisgenoot,
  Ik,
  Koppellink,
  Poging,
  Sleutel,
  Status,
  Uitnodiging,
  UitnodigingInfo,
} from "../shared/api.ts";
import { apparaatNaam } from "./apparaat.ts";
import { randomToken, safeEqual, sha256Hex } from "./crypto.ts";
import { leesHuisgenoten, maakUitnodiging, verwijderHuisgenoot, zoekUitnodiging } from "./diensten/huis.ts";
import type { Env } from "./env.ts";
import { clearSessionCookie, HttpError, json, readJson, sameOrigin, sessionCookie } from "./http.ts";
import { stuurCode } from "./mail.ts";
import {
  CODE_MINUTEN,
  cleanCode,
  cleanEmail,
  codeHash,
  codeKlopt,
  type Doel,
  MAX_CODES_PER_KWARTIER,
  MAX_POGINGEN,
  maakCode,
} from "./mailcode.ts";
import {
  bewaarUitdaging,
  controleerInlog,
  controleerRegistratie,
  inlogOpties,
  insertSleutel,
  pakUitdaging,
  registratieOpties,
  rpVan,
} from "./passkeys.ts";
import {
  type Auth,
  createSession,
  currentUser,
  endSession,
  insertSession,
  loadIk,
  newSessionToken,
  requireUser,
  SESSION_SECONDS,
} from "./session.ts";
import { cleanName, isObject, shortText } from "./validate.ts";

const KOPPEL_MS = 15 * 60_000;
const MAX_NAAM = 40;
const MAX_HUIS = 60;

interface Ctx {
  request: Request;
  env: Env;
  url: URL;
  id?: string;
}

type Handler = (ctx: Ctx) => Promise<Response>;

const ROUTES: Record<string, Handler> = {
  "GET /api/status": status,
  "POST /api/inrichten/opties": inrichtenOpties,
  "POST /api/inrichten/klaar": inrichtenKlaar,
  "POST /api/inloggen/opties": inloggenOpties,
  "POST /api/inloggen/klaar": inloggenKlaar,
  "POST /api/koppelen": koppelen,
  "POST /api/koppellink": koppellinkMaken,
  "GET /api/sleutels": sleutels,
  "POST /api/sleutels/nieuw/opties": nieuweSleutelOpties,
  "POST /api/sleutels/nieuw/klaar": nieuweSleutelKlaar,
  "POST /api/mailcode/aanvragen": mailcodeAanvragen,
  "POST /api/mailcode/inloggen": mailcodeInloggen,
  "POST /api/mail/instellen": mailInstellen,
  "POST /api/mail/bevestigen": mailBevestigen,
  "POST /api/uitloggen": uitloggen,
  "GET /api/huis": huis,
  "POST /api/uitnodigingen": uitnodigingMaken,
  "POST /api/uitnodiging/bekijk": uitnodigingBekijken,
  "POST /api/uitnodiging/opties": uitnodigingOpties,
  "POST /api/uitnodiging/klaar": uitnodigingKlaar,
};

/** Adressen met een id erin. */
const ROUTES_MET_ID: [string, RegExp, Handler][] = [
  ["DELETE", /^\/api\/huis\/leden\/([A-Za-z0-9_-]{1,64})$/, huisgenootVerwijderen],
];

function zoekRoute(methode: string, pad: string): { handler: Handler; id?: string } | "verkeerdeMethode" | null {
  const vast = ROUTES[`${methode} ${pad}`];
  if (vast) return { handler: vast };
  let bestaat = Object.keys(ROUTES).some((route) => route.endsWith(` ${pad}`));
  for (const [m, patroon, handler] of ROUTES_MET_ID) {
    const gevonden = patroon.exec(pad);
    if (!gevonden) continue;
    if (m === methode) return { handler, id: gevonden[1] };
    bestaat = true;
  }
  return bestaat ? "verkeerdeMethode" : null;
}

export async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  try {
    const route = zoekRoute(request.method, url.pathname);
    if (route === "verkeerdeMethode") throw new HttpError(405, "Dat kan hier niet.");
    if (!route) throw new HttpError(404, "Onbekend adres.");
    // Alles wat iets verandert, moet van Panklaar zelf komen (bescherming tegen andere sites).
    if (request.method !== "GET" && !sameOrigin(request)) throw new HttpError(403, "Verzoek geweigerd.");
    return await route.handler({ request, env, url, id: route.id });
  } catch (err) {
    if (err instanceof HttpError) return json({ fout: err.message }, err.status);
    // Alleen de foutmelding loggen (zonder verzoek of sleutel), zodat duidelijk is wat er misging.
    console.error("Panklaar API-fout", url.pathname, err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    return json({ fout: "Er ging iets mis bij Panklaar. Probeer het zo nog eens." }, 500);
  }
}

/** Per internetadres een beperkt aantal pogingen per minuut. */
async function rem(env: Env, request: Request, soort: string): Promise<void> {
  if (!env.RATE) return;
  const ip = request.headers.get("CF-Connecting-IP") ?? "onbekend";
  const { success } = await env.RATE.limit({ key: `${soort}:${ip}` });
  if (!success) throw new HttpError(429, "Even rustig aan. Probeer het over een minuut nog eens.");
}

function koekje(token: string): Record<string, string> {
  return { "Set-Cookie": sessionCookie(token, SESSION_SECONDS) };
}

function verlengd(auth: Auth | null): Record<string, string> {
  return auth?.refreshed ? koekje(auth.token) : {};
}

async function isIngericht(env: Env): Promise<boolean> {
  const rij = await env.DB.prepare("SELECT EXISTS (SELECT 1 FROM users) AS ja").first<{ ja: number }>();
  return rij?.ja === 1;
}

async function ingelogd(env: Env, userId: string, token: string): Promise<Response> {
  const ik = await loadIk(env, userId);
  if (!ik) throw new HttpError(401, "Dit account bestaat niet meer.");
  return json({ ik } satisfies { ik: Ik }, 200, koekje(token));
}

// ---- status ----

async function status({ request, env }: Ctx): Promise<Response> {
  const auth = await currentUser(env, request);
  const body: Status = { ingericht: auth !== null || (await isIngericht(env)), ik: auth?.ik ?? null };
  return json(body, 200, verlengd(auth));
}

// ---- inrichten: de allereerste gebruiker, met de geheime welkomstcode ----

async function inrichtenOpties({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "inrichten");
  const body = await readJson(request);
  const verwacht = env.SETUP_TOKEN ?? "";
  const code = shortText(body.code, 200) ?? "";
  if (verwacht.length < 16 || !(await safeEqual(code, verwacht))) {
    throw new HttpError(403, "Deze welkomstlink klopt niet. Vraag een nieuwe.");
  }
  if (await isIngericht(env)) throw new HttpError(409, "Panklaar is al ingericht. Log in met Face ID.");
  const naam = cleanName(body.naam, MAX_NAAM);
  if (!naam) throw new HttpError(400, `Vul je naam in (maximaal ${MAX_NAAM} tekens).`);
  const huis = cleanName(body.huis, MAX_HUIS);
  if (!huis) throw new HttpError(400, `Geef het huis een naam (maximaal ${MAX_HUIS} tekens).`);

  const rp = rpVan(request);
  const userId = randomToken(16);
  const opties = await registratieOpties(rp, { id: userId, naam }, []);
  const uitdaging = await bewaarUitdaging(env, "setup", rp, opties.challenge, userId, JSON.stringify({ naam, huis }));
  return json({ uitdaging, opties });
}

async function inrichtenKlaar({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "inrichten");
  const body = await readJson(request, 40_000);
  const rij = await pakUitdaging(env, body.uitdaging, "setup", rpVan(request));
  const gegevens: unknown = JSON.parse(rij.data ?? "null");
  const naam = isObject(gegevens) ? cleanName(gegevens.naam, MAX_NAAM) : null;
  const huis = isObject(gegevens) ? cleanName(gegevens.huis, MAX_HUIS) : null;
  // Een uitdaging voor een uitnodiging telt hier niet: die maakt een huisgenoot, geen nieuw huis.
  const viaUitnodiging = isObject(gegevens) && "uitnodiging" in gegevens;
  if (!rij.user_id || !naam || !huis || viaUitnodiging) {
    throw new HttpError(400, "Er ging iets mis. Begin opnieuw met de welkomstlink.");
  }
  const sleutel = await controleerRegistratie(rij, body.antwoord);

  const userId = rij.user_id;
  const householdId = randomToken(16);
  const { token, tokenHash } = await newSessionToken();
  const now = Date.now();
  const nogLeeg = "NOT EXISTS (SELECT 1 FROM users)";
  // Alles in één keer, en alleen als er nog niemand is: twee mensen tegelijk kunnen Panklaar niet allebei inrichten.
  const uitkomst = await env.DB.batch([
    env.DB.prepare(`INSERT INTO households (id, name, created_at) SELECT ?, ?, ? WHERE ${nogLeeg}`).bind(
      householdId,
      huis,
      now,
    ),
    env.DB.prepare(
      `INSERT INTO users (id, household_id, name, role, created_at)
       SELECT ?, ?, ?, 'owner', ? WHERE ${nogLeeg} AND EXISTS (SELECT 1 FROM households WHERE id = ?)`,
    ).bind(userId, householdId, naam, now, householdId),
    insertSleutel(env, userId, sleutel, apparaatNaam(request.headers.get("User-Agent")), now),
    insertSession(env, tokenHash, userId, now),
  ]);
  if (uitkomst[1]?.meta.changes !== 1) throw new HttpError(409, "Panklaar is al ingericht. Log in met Face ID.");
  return ingelogd(env, userId, token);
}

// ---- inloggen met Face ID ----

async function inloggenOpties({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "inloggen");
  const rp = rpVan(request);
  const opties = await inlogOpties(rp);
  const uitdaging = await bewaarUitdaging(env, "login", rp, opties.challenge, null);
  return json({ uitdaging, opties });
}

async function inloggenKlaar({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "inloggen");
  const body = await readJson(request, 40_000);
  const rij = await pakUitdaging(env, body.uitdaging, "login", rpVan(request));
  const userId = await controleerInlog(env, rij, body.antwoord);
  return ingelogd(env, userId, await createSession(env, userId));
}

// ---- koppelen: een nieuw apparaat binnenlaten met een eenmalige link ----

async function koppelen({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "koppelen");
  const body = await readJson(request);
  const code = shortText(body.code, 100);
  if (!code) throw new HttpError(400, "Deze koppellink is niet compleet.");
  const now = Date.now();
  const rij = await env.DB.prepare(
    `UPDATE login_links SET used_at = ?
      WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
      RETURNING user_id`,
  )
    .bind(now, await sha256Hex(code), now)
    .first<{ user_id: string }>();
  if (!rij) throw new HttpError(410, "Deze koppellink is verlopen of al gebruikt. Maak een nieuwe.");
  return ingelogd(env, rij.user_id, await createSession(env, rij.user_id));
}

async function koppellinkMaken({ request, env, url }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await rem(env, request, "koppellink");
  const token = randomToken(32);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM login_links WHERE expires_at < ? OR used_at IS NOT NULL").bind(now),
    env.DB.prepare("INSERT INTO login_links (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(
      await sha256Hex(token),
      auth.ik.id,
      now,
      now + KOPPEL_MS,
    ),
  ]);
  const body: Koppellink = { link: `${url.origin}/#koppel=${token}`, verloopt: now + KOPPEL_MS };
  return json(body, 200, verlengd(auth));
}

// ---- Face ID-sleutels van de ingelogde gebruiker ----

interface SleutelLijstRij {
  id: string;
  device: string | null;
  backed_up: number;
  created_at: number;
  last_used: number | null;
}

async function sleutels({ request, env }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  const { results } = await env.DB.prepare(
    "SELECT id, device, backed_up, created_at, last_used FROM passkeys WHERE user_id = ? ORDER BY created_at",
  )
    .bind(auth.ik.id)
    .all<SleutelLijstRij>();
  const lijst: Sleutel[] = results.map((r) => ({
    id: r.id,
    apparaat: r.device ?? "Apparaat",
    gesynchroniseerd: r.backed_up === 1,
    gemaakt: r.created_at,
    laatstGebruikt: r.last_used,
  }));
  return json({ sleutels: lijst }, 200, verlengd(auth));
}

async function nieuweSleutelOpties({ request, env }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await rem(env, request, "sleutel");
  const { results } = await env.DB.prepare("SELECT id, transports FROM passkeys WHERE user_id = ?")
    .bind(auth.ik.id)
    .all<{ id: string; transports: string | null }>();
  const rp = rpVan(request);
  const opties = await registratieOpties(rp, { id: auth.ik.id, naam: auth.ik.naam }, results);
  const uitdaging = await bewaarUitdaging(env, "register", rp, opties.challenge, auth.ik.id);
  return json({ uitdaging, opties });
}

async function nieuweSleutelKlaar({ request, env }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await rem(env, request, "sleutel");
  const body = await readJson(request, 40_000);
  const rij = await pakUitdaging(env, body.uitdaging, "register", rpVan(request));
  if (rij.user_id !== auth.ik.id) throw new HttpError(403, "Deze uitdaging hoort niet bij jou.");
  const sleutel = await controleerRegistratie(rij, body.antwoord);
  const bestaat = await env.DB.prepare("SELECT 1 AS ja FROM passkeys WHERE id = ?").bind(sleutel.id).first();
  if (bestaat) throw new HttpError(409, "Deze Face ID is al gekoppeld.");
  await insertSleutel(env, auth.ik.id, sleutel, apparaatNaam(request.headers.get("User-Agent")), Date.now()).run();
  return json({ ok: true });
}

// ---- inloggen en mailadres bevestigen met een code per mail ----

const KWARTIER = 15 * 60_000;
const ONGELDIGE_CODE = "Deze code klopt niet of is verlopen. Controleer de code of vraag een nieuwe aan.";

/** Maakt een code, mailt hem en bewaart alleen de hash. Geeft de poging terug. */
async function maakEnStuurCode(env: Env, userId: string, naam: string, email: string, doel: Doel): Promise<string> {
  const now = Date.now();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_codes WHERE user_id = ? AND created_at > ?")
    .bind(userId, now - KWARTIER)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= MAX_CODES_PER_KWARTIER) {
    throw new HttpError(429, "Er zijn net al een paar codes verstuurd. Kijk in je mail of probeer het over een kwartier.");
  }
  const poging = randomToken(16);
  const code = maakCode();
  await stuurCode(env, email, naam, code, doel);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM mail_codes WHERE expires_at < ?").bind(now),
    env.DB.prepare(
      `INSERT INTO mail_codes (id, user_id, email, purpose, code_hash, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(poging, userId, email, doel, await codeHash(poging, code), now, now + CODE_MINUTEN * 60_000),
  ]);
  return poging;
}

/**
 * Controleert een code. Elke poging telt eerst mee (hooguit 5), pas daarna wordt vergeleken.
 * Bij een goede code verdwijnt hij meteen: elke code werkt één keer.
 */
async function pakCode(
  env: Env,
  body: Record<string, unknown>,
  doel: Doel,
): Promise<{ user_id: string; email: string }> {
  const poging = shortText(body.poging, 64);
  const code = cleanCode(body.code);
  if (!poging || !code) throw new HttpError(400, ONGELDIGE_CODE);
  const now = Date.now();
  const rij = await env.DB.prepare(
    `UPDATE mail_codes SET attempts = attempts + 1
      WHERE id = ? AND purpose = ? AND attempts < ? AND expires_at > ?
      RETURNING user_id, email, code_hash`,
  )
    .bind(poging, doel, MAX_POGINGEN, now)
    .first<{ user_id: string; email: string; code_hash: string }>();
  if (!rij || !(await codeKlopt(poging, code, rij.code_hash))) throw new HttpError(400, ONGELDIGE_CODE);
  const weg = await env.DB.prepare("DELETE FROM mail_codes WHERE id = ? RETURNING id").bind(poging).first();
  if (!weg) throw new HttpError(400, ONGELDIGE_CODE);
  return { user_id: rij.user_id, email: rij.email };
}

async function mailcodeAanvragen({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "mailcode");
  const body = await readJson(request);
  const email = cleanEmail(body.email);
  if (!email) throw new HttpError(400, "Vul een geldig mailadres in.");
  const gebruiker = await env.DB.prepare("SELECT id, name FROM users WHERE email = ? AND removed_at IS NULL")
    .bind(email)
    .first<{ id: string; name: string }>();
  // Onbekend adres: hetzelfde antwoord, zodat niemand kan uitproberen wie er in Panklaar zit.
  const poging = gebruiker
    ? await maakEnStuurCode(env, gebruiker.id, gebruiker.name, email, "login")
    : randomToken(16);
  return json({ poging } satisfies Poging);
}

async function mailcodeInloggen({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "mailcode");
  const body = await readJson(request);
  const { user_id } = await pakCode(env, body, "login");
  return ingelogd(env, user_id, await createSession(env, user_id));
}

async function mailInstellen({ request, env }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await rem(env, request, "mailcode");
  const body = await readJson(request);
  const email = cleanEmail(body.email);
  if (!email) throw new HttpError(400, "Vul een geldig mailadres in.");
  const bezet = await env.DB.prepare("SELECT 1 AS ja FROM users WHERE email = ? AND id <> ?")
    .bind(email, auth.ik.id)
    .first();
  if (bezet) throw new HttpError(409, "Dit mailadres hoort al bij iemand anders in Panklaar.");
  const poging = await maakEnStuurCode(env, auth.ik.id, auth.ik.naam, email, "confirm");
  return json({ poging } satisfies Poging, 200, verlengd(auth));
}

async function mailBevestigen({ request, env }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await rem(env, request, "mailcode");
  const body = await readJson(request);
  const { user_id, email } = await pakCode(env, body, "confirm");
  if (user_id !== auth.ik.id) throw new HttpError(400, ONGELDIGE_CODE);
  try {
    await env.DB.prepare("UPDATE users SET email = ? WHERE id = ?").bind(email, auth.ik.id).run();
  } catch {
    throw new HttpError(409, "Dit mailadres hoort al bij iemand anders in Panklaar.");
  }
  const ik = await loadIk(env, auth.ik.id);
  return json({ ik } satisfies { ik: Ik | null }, 200, verlengd(auth));
}

async function uitloggen({ request, env }: Ctx): Promise<Response> {
  const auth = await currentUser(env, request);
  if (auth) await endSession(env, auth.tokenHash);
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
}

// ---- het huis en huisgenoten uitnodigen ----

async function huis({ request, env }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  const leden: Huisgenoot[] = await leesHuisgenoten(env, auth.wie);
  return json({ leden }, 200, verlengd(auth));
}

async function huisgenootVerwijderen({ request, env, id }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await verwijderHuisgenoot(env, auth.wie, id);
  const leden: Huisgenoot[] = await leesHuisgenoten(env, auth.wie);
  return json({ leden }, 200, verlengd(auth));
}

async function uitnodigingMaken({ request, env, url }: Ctx): Promise<Response> {
  const auth = await requireUser(env, request);
  await rem(env, request, "uitnodiging");
  const body: Uitnodiging = await maakUitnodiging(env, auth.wie, url.origin);
  return json(body, 201, verlengd(auth));
}

function uitnodigingsCode(body: Record<string, unknown>): string {
  const code = shortText(body.code, 100);
  if (!code) throw new HttpError(400, "Deze uitnodiging is niet compleet.");
  return code;
}

async function uitnodigingBekijken({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "uitnodiging");
  const open = await zoekUitnodiging(env, uitnodigingsCode(await readJson(request)));
  const body: UitnodigingInfo = { huis: open.huis, van: open.van };
  return json(body);
}

async function uitnodigingOpties({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "uitnodiging");
  const body = await readJson(request);
  const open = await zoekUitnodiging(env, uitnodigingsCode(body));
  const naam = cleanName(body.naam, MAX_NAAM);
  if (!naam) throw new HttpError(400, `Vul je naam in (maximaal ${MAX_NAAM} tekens).`);
  const rp = rpVan(request);
  const userId = randomToken(16);
  const opties = await registratieOpties(rp, { id: userId, naam }, []);
  const uitdaging = await bewaarUitdaging(
    env,
    "setup",
    rp,
    opties.challenge,
    userId,
    JSON.stringify({ uitnodiging: open.tokenHash, naam }),
  );
  return json({ uitdaging, opties });
}

async function uitnodigingKlaar({ request, env }: Ctx): Promise<Response> {
  await rem(env, request, "uitnodiging");
  const body = await readJson(request, 40_000);
  const rij = await pakUitdaging(env, body.uitdaging, "setup", rpVan(request));
  const gegevens: unknown = JSON.parse(rij.data ?? "null");
  const naam = isObject(gegevens) ? cleanName(gegevens.naam, MAX_NAAM) : null;
  const tokenHash = isObject(gegevens) ? shortText(gegevens.uitnodiging, 64) : null;
  if (!rij.user_id || !naam || !tokenHash) throw new HttpError(400, "Er ging iets mis. Open de uitnodiging opnieuw.");
  const sleutel = await controleerRegistratie(rij, body.antwoord);

  const userId = rij.user_id;
  const { token, tokenHash: sessieHash } = await newSessionToken();
  const now = Date.now();
  // In één keer, en alleen zolang de uitnodiging nog open is: de huisgenoot maken en de uitnodiging opmaken.
  // Een batch is één transactie; twee mensen tegelijk met dezelfde link kunnen er dus niet allebei in.
  const uitkomst = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users (id, household_id, name, role, created_at)
       SELECT ?, household_id, ?, 'member', ? FROM invites
        WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?`,
    ).bind(userId, naam, now, tokenHash, now),
    env.DB.prepare(
      `UPDATE invites SET used_at = ?, used_by = ?
        WHERE token_hash = ? AND used_at IS NULL AND EXISTS (SELECT 1 FROM users WHERE id = ? AND removed_at IS NULL)`,
    ).bind(now, userId, tokenHash, userId),
    insertSleutel(env, userId, sleutel, apparaatNaam(request.headers.get("User-Agent")), now),
    insertSession(env, sessieHash, userId, now),
  ]);
  if (uitkomst[0]?.meta.changes !== 1) {
    throw new HttpError(410, "Deze uitnodiging is verlopen of al gebruikt. Vraag een nieuwe.");
  }
  return ingelogd(env, userId, token);
}


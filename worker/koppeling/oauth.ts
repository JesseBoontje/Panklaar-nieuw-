// De Claude-koppeling (B7): inloggen en toestaan met OAuth, in dezelfde Worker als de rest van Panklaar.
// Bibliotheek: @cloudflare/workers-oauth-provider. Toegangsbewijzen gelden een uur; ontkoppelen werkt meteen (tabel koppelingen).
//
// - /mcp is de koppeling zelf (alleen met een geldig toegangsbewijs), zie mcp.ts.
// - /authorize is van ons: het verzoek wordt gecontroleerd en kort bewaard, daarna kiest de gebruiker in de app
//   (ingelogd met Face ID zoals altijd) "Toestaan" of "Weigeren".
// - /oauth/token, /oauth/register en /.well-known/... doet de bibliotheek.
// - Claude doet alles via dezelfde API-routes als de app, met dezelfde controles (zie mcp.ts).
// - Ontkoppelen werkt meteen: de koppeling wordt ingetrokken en in D1 (tabel koppelingen) gemarkeerd; /mcp controleert dat.

import {
  AuthorizationError,
  authorizationErrorRedirect,
  getOAuthApi,
  type OAuthHelpers,
  OAuthProvider,
  type OAuthProviderOptions,
} from "@cloudflare/workers-oauth-provider";
import type { Koppeling, KoppelVerzoek } from "../../shared/api.ts";
import { randomToken } from "../crypto.ts";
import type { Env } from "../env.ts";
import { HttpError } from "../http.ts";
import type { Wie } from "../session.ts";

export const LEZEN = "panklaar:lezen";
export const SCHRIJVEN = "panklaar:schrijven";
const RECHTEN = [LEZEN, SCHRIJVEN];

/** Hoe lang een verzoek om toestemming bewaard blijft (in seconden). */
const VERZOEK_SECONDEN = 15 * 60;
/** Een toegangsbewijs geldt een uur (ontkoppelen werkt toch meteen, via de tabel koppelingen). */
const TOEGANG_SECONDEN = 3600;

/** De gegevens die Panklaar bij elke koppeling meekrijgt (versleuteld in het toegangsbewijs). */
export interface KoppelProps {
  userId: string;
  /** Eigen nummer van deze koppeling, om ontkoppelen meteen te laten werken. */
  koppeling: string;
}

/** Alleen op deze adressen bestaat de koppeling: productie, de proeflinks en lokaal testen. */
export function isPanklaarAdres(origin: string): boolean {
  return (
    origin === "https://panklaar.djez.app" ||
    /^https:\/\/[a-z0-9-]+-panklaar\.jesseboontje-1aa\.workers\.dev$/.test(origin) ||
    /^http:\/\/localhost:\d{2,5}$/.test(origin)
  );
}

type Handler = { fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response> };

/** De instellingen voor één webadres: het toegangsbewijs hoort bij precies dat adres. */
export function opties(origin: string, mcp: Handler, app: Handler): OAuthProviderOptions<Env> {
  return {
    apiRoute: `${origin}/mcp`,
    apiHandler: mcp as OAuthProviderOptions<Env>["apiHandler"],
    defaultHandler: app as OAuthProviderOptions<Env>["defaultHandler"],
    authorizeEndpoint: `${origin}/authorize`,
    tokenEndpoint: `${origin}/oauth/token`,
    clientRegistrationEndpoint: `${origin}/oauth/register`,
    scopesSupported: [...RECHTEN, "offline_access"],
    resourceMetadata: {
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      resource_name: "Panklaar",
    },
    // Claude vraagt meteen om lezen én toevoegen; in het scherm "Toestaan" ziet de gebruiker allebei.
    requiredScopes: [LEZEN, SCHRIJVEN],
    accessTokenTTL: TOEGANG_SECONDEN,
  } as OAuthProviderOptions<Env>;
}

const providers = new Map<string, OAuthProvider<Env>>();

/** De OAuth-laag voor dit adres (één per adres, hergebruikt zolang de Worker draait). */
export function providerVoor(origin: string, mcp: Handler, app: Handler): OAuthProvider<Env> {
  let p = providers.get(origin);
  if (!p) {
    p = new OAuthProvider<Env>(opties(origin, mcp, app));
    providers.set(origin, p);
  }
  return p;
}

function helpers(env: Env, origin: string): OAuthHelpers {
  if (!env.OAUTH_KV) throw new HttpError(503, "De koppeling met Claude staat hier (nog) niet aan.");
  const leeg: Handler = { fetch: async () => new Response(null, { status: 404 }) };
  return getOAuthApi(opties(origin, leeg, leeg), env);
}

interface BewaardVerzoek {
  url: string;
  app: string;
  rechten: string[];
}

function appNaam(naam: string | undefined, clientId: string): string {
  const schoon = [...(naam ?? "")]
    .filter((t) => t.charCodeAt(0) > 0x1f && t.charCodeAt(0) !== 0x7f && t !== "<" && t !== ">")
    .join("")
    .trim()
    .slice(0, 60);
  if (schoon) return schoon;
  try {
    return new URL(clientId).hostname;
  } catch {
    return "Een app";
  }
}

/**
 * GET /authorize: controleert het verzoek (app, terugadres, PKCE), bewaart het een kwartier
 * en stuurt de gebruiker naar het scherm "Toestaan" in de app.
 */
export async function autoriseer(request: Request, env: Env): Promise<Response> {
  const origin = new URL(request.url).origin;
  if (!env.OAUTH_KV) return new Response("De koppeling met Claude staat hier (nog) niet aan.", { status: 503 });
  const oauth = helpers(env, origin);
  let verzoek;
  try {
    verzoek = await oauth.parseAuthRequest(request);
  } catch (err) {
    if (!(err instanceof AuthorizationError)) throw err;
    if (err.redirectTo) return Response.redirect(err.redirectTo, 302);
    return new Response(`Dit koppelverzoek klopt niet: ${err.description}`, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const client = await oauth.lookupClient(verzoek.clientId);
  const id = randomToken(24);
  const bewaard: BewaardVerzoek = {
    url: request.url,
    app: appNaam(client?.clientName, verzoek.clientId),
    rechten: verzoek.scope.filter((s) => RECHTEN.includes(s)),
  };
  await env.OAUTH_KV.put(`panklaar-verzoek:${id}`, JSON.stringify(bewaard), { expirationTtl: VERZOEK_SECONDEN });
  return Response.redirect(`${origin}/toestaan#verzoek=${id}`, 302);
}

async function leesVerzoek(env: Env, id: unknown): Promise<BewaardVerzoek> {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(id) || !env.OAUTH_KV) throw verlopen();
  const tekst = await env.OAUTH_KV.get(`panklaar-verzoek:${id}`);
  if (!tekst) throw verlopen();
  return JSON.parse(tekst) as BewaardVerzoek;
}

function verlopen(): HttpError {
  return new HttpError(404, "Dit koppelverzoek is verlopen. Begin in Claude opnieuw met koppelen.");
}

/** Wat het scherm "Toestaan" laat zien. */
export async function bekijkVerzoek(env: Env, id: unknown): Promise<KoppelVerzoek> {
  const v = await leesVerzoek(env, id);
  // Zonder rechten vraagt de app toch om lezen (dat is het minimum).
  const rechten = v.rechten.length ? v.rechten : [LEZEN];
  return { app: v.app, lezen: rechten.includes(LEZEN), schrijven: rechten.includes(SCHRIJVEN) };
}

/** Toestaan of weigeren. Geeft het adres terug waar de app de gebruiker heen stuurt (terug naar Claude). */
export async function beslisVerzoek(env: Env, wie: Wie, origin: string, id: unknown, toestaan: boolean): Promise<string> {
  const v = await leesVerzoek(env, id);
  await env.OAUTH_KV?.delete(`panklaar-verzoek:${id as string}`);
  const oauth = helpers(env, origin);
  const verzoek = await oauth.parseAuthRequest(new Request(v.url));
  if (!toestaan) {
    return authorizationErrorRedirect({ redirectUri: verzoek.redirectUri, state: verzoek.state, issuer: origin }, "access_denied");
  }
  const rechten = v.rechten.length ? v.rechten : [LEZEN];
  const scope = [...rechten, ...(verzoek.scope.includes("offline_access") ? ["offline_access"] : [])];
  const props: KoppelProps = { userId: wie.id, koppeling: randomToken(16) };
  const nu = Date.now();
  // Opnieuw koppelen vanuit dezelfde app vervangt de oude koppeling (de bibliotheek trekt die ook in).
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE koppelingen SET revoked_at = ? WHERE user_id = ? AND client_id = ? AND revoked_at IS NULL",
    ).bind(nu, wie.id, verzoek.clientId),
    env.DB.prepare(
      "INSERT INTO koppelingen (id, user_id, household_id, client_id, app, scope, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(props.koppeling, wie.id, wie.huis, verzoek.clientId, v.app, scope.join(" "), nu),
  ]);
  const { redirectTo } = await oauth.completeAuthorization({
    request: verzoek,
    userId: wie.id,
    metadata: { app: v.app, koppeling: props.koppeling, huis: wie.huis },
    scope,
    props,
  });
  return redirectTo;
}

/** De koppelingen van deze gebruiker, voor "Gekoppelde apps" in Instellingen. Uit D1, want KV loopt achter. */
export async function leesKoppelingen(env: Env, wie: Wie): Promise<Koppeling[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, app, scope, created_at FROM koppelingen
      WHERE user_id = ? AND household_id = ? AND revoked_at IS NULL ORDER BY created_at DESC`,
  )
    .bind(wie.id, wie.huis)
    .all<{ id: string; app: string; scope: string; created_at: number }>();
  return results.map((r) => ({ id: r.id, app: r.app, schrijven: r.scope.split(" ").includes(SCHRIJVEN), sinds: r.created_at }));
}

/**
 * Ontkoppelen: meteen. In D1 gemarkeerd (daar kijkt /mcp naar), en daarna ook ingetrokken bij de bibliotheek,
 * zodat er geen nieuwe toegangsbewijzen meer komen. Dat laatste kan een minuut achterlopen; D1 niet.
 */
export async function ontkoppel(env: Env, wie: Wie, origin: string, koppeling: unknown): Promise<void> {
  if (typeof koppeling !== "string" || koppeling.length > 64) throw new HttpError(404, "Deze koppeling bestaat niet (meer).");
  const r = await env.DB.prepare(
    "UPDATE koppelingen SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL RETURNING client_id",
  )
    .bind(Date.now(), koppeling, wie.id)
    .first<{ client_id: string }>();
  if (!r) throw new HttpError(404, "Deze koppeling bestaat niet (meer).");
  if (!env.OAUTH_KV) return;
  try {
    const oauth = helpers(env, origin);
    const { items } = await oauth.listUserGrants(wie.id);
    for (const g of items) {
      if ((g.metadata as { koppeling?: string } | null)?.koppeling === koppeling) await oauth.revokeGrant(g.id, wie.id);
    }
  } catch (err) {
    // Niet erg: /mcp weigert deze koppeling al via D1.
    console.error("Intrekken bij de OAuth-bibliotheek lukte niet", err instanceof Error ? err.message : String(err));
  }
}

/** Mag deze koppeling (nog)? Alleen als hij bestaat, bij deze gebruiker hoort en niet ontkoppeld is. */
export async function isActief(env: Env, koppeling: string, userId: string): Promise<boolean> {
  const r = await env.DB.prepare("SELECT revoked_at FROM koppelingen WHERE id = ? AND user_id = ?")
    .bind(koppeling, userId)
    .first<{ revoked_at: number | null }>();
  return r !== null && r.revoked_at === null;
}

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransport,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { randomToken } from "./crypto.ts";
import type { Env } from "./env.ts";
import { HttpError } from "./http.ts";
import { isObject, shortText } from "./validate.ts";

/** EdDSA, ES256 (iPhone, Android) en RS256 (Windows Hello). */
const ALGORITMES = [-8, -7, -257];
const UITDAGING_MS = 5 * 60_000;
const WACHTTIJD_MS = 120_000;

/** De site waarvoor Face ID geldt: precies het adres waarop Panklaar nu draait. */
export interface Rp {
  rpID: string;
  origin: string;
}

export function rpVan(request: Request): Rp {
  const url = new URL(request.url);
  return { rpID: url.hostname, origin: url.origin };
}

export type Soort = "setup" | "register" | "login";

export interface UitdagingRij {
  user_id: string | null;
  challenge: string;
  rp_id: string;
  origin: string;
  data: string | null;
  expires_at: number;
}

export async function bewaarUitdaging(
  env: Env,
  soort: Soort,
  rp: Rp,
  challenge: string,
  userId: string | null,
  data: string | null = null,
): Promise<string> {
  const id = randomToken(16);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM challenges WHERE expires_at < ?").bind(now),
    env.DB.prepare(
      "INSERT INTO challenges (id, kind, user_id, challenge, rp_id, origin, data, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(id, soort, userId, challenge, rp.rpID, rp.origin, data, now + UITDAGING_MS),
  ]);
  return id;
}

/** Haalt een uitdaging op en wist hem meteen: elke uitdaging werkt maar één keer. */
export async function pakUitdaging(env: Env, id: unknown, soort: Soort, rp: Rp): Promise<UitdagingRij> {
  const sleutel = shortText(id, 64);
  if (!sleutel) throw new HttpError(400, "Er ontbreekt iets in het verzoek. Probeer het nog eens.");
  const rij = await env.DB.prepare(
    "DELETE FROM challenges WHERE id = ? AND kind = ? RETURNING user_id, challenge, rp_id, origin, data, expires_at",
  )
    .bind(sleutel, soort)
    .first<UitdagingRij>();
  if (!rij || rij.expires_at < Date.now() || rij.rp_id !== rp.rpID || rij.origin !== rp.origin) {
    throw new HttpError(400, "Dat duurde te lang. Probeer het nog een keer.");
  }
  return rij;
}

export interface BestaandeSleutel {
  id: string;
  transports: string | null;
}

function leesTransports(waarde: string | null): AuthenticatorTransport[] | undefined {
  if (!waarde) return undefined;
  try {
    const lijst: unknown = JSON.parse(waarde);
    return Array.isArray(lijst) ? (lijst.filter((t) => typeof t === "string") as AuthenticatorTransport[]) : undefined;
  } catch {
    return undefined;
  }
}

export function registratieOpties(
  rp: Rp,
  gebruiker: { id: string; naam: string },
  bestaand: BestaandeSleutel[],
): Promise<PublicKeyCredentialCreationOptionsJSON> {
  return generateRegistrationOptions({
    rpName: "Panklaar",
    rpID: rp.rpID,
    userName: gebruiker.naam,
    userDisplayName: gebruiker.naam,
    userID: new TextEncoder().encode(gebruiker.id).slice(),
    attestationType: "none",
    excludeCredentials: bestaand.map((k) => ({ id: k.id, transports: leesTransports(k.transports) })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    supportedAlgorithmIDs: ALGORITMES,
    timeout: WACHTTIJD_MS,
  });
}

export interface NieuweSleutel {
  id: string;
  publicKey: string;
  counter: number;
  transports: string | null;
  backedUp: boolean;
}

export async function controleerRegistratie(rij: UitdagingRij, antwoord: unknown): Promise<NieuweSleutel> {
  if (!isObject(antwoord)) throw new HttpError(400, "Face ID gaf geen antwoord. Probeer het nog eens.");
  let uitkomst;
  try {
    uitkomst = await verifyRegistrationResponse({
      response: antwoord as unknown as RegistrationResponseJSON,
      expectedChallenge: rij.challenge,
      expectedOrigin: rij.origin,
      expectedRPID: rij.rp_id,
      requireUserVerification: true,
      supportedAlgorithmIDs: ALGORITMES,
    });
  } catch (err) {
    console.warn("Face ID-registratie geweigerd:", err instanceof Error ? err.message : String(err));
    throw new HttpError(400, "Face ID instellen lukte niet. Probeer het nog eens.");
  }
  if (!uitkomst.verified || !uitkomst.registrationInfo) {
    throw new HttpError(400, "Face ID instellen lukte niet. Probeer het nog eens.");
  }
  const { credential, credentialBackedUp } = uitkomst.registrationInfo;
  return {
    id: credential.id,
    publicKey: isoBase64URL.fromBuffer(credential.publicKey),
    counter: credential.counter,
    transports: credential.transports?.length ? JSON.stringify(credential.transports) : null,
    backedUp: credentialBackedUp,
  };
}

/** Sleutel opslaan, alleen als de gebruiker bestaat. Bruikbaar in een batch. */
export function insertSleutel(
  env: Env,
  userId: string,
  sleutel: NieuweSleutel,
  apparaat: string,
  now: number,
): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO passkeys (id, user_id, public_key, counter, transports, device, backed_up, created_at)
     SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND removed_at IS NULL)`,
  ).bind(
    sleutel.id,
    userId,
    sleutel.publicKey,
    sleutel.counter,
    sleutel.transports,
    apparaat,
    sleutel.backedUp ? 1 : 0,
    now,
    userId,
  );
}

export function inlogOpties(rp: Rp): Promise<PublicKeyCredentialRequestOptionsJSON> {
  // Geen lijst met sleutels: de telefoon laat zelf zien welke Face ID bij Panklaar hoort.
  return generateAuthenticationOptions({ rpID: rp.rpID, userVerification: "required", timeout: WACHTTIJD_MS });
}

interface SleutelRij {
  id: string;
  user_id: string;
  public_key: string;
  counter: number;
  transports: string | null;
}

/** Controleert een inlogpoging met Face ID en geeft de gebruiker terug. */
export async function controleerInlog(env: Env, rij: UitdagingRij, antwoord: unknown): Promise<string> {
  if (!isObject(antwoord) || !shortText(antwoord.id, 1400)) {
    throw new HttpError(400, "Face ID gaf geen antwoord. Probeer het nog eens.");
  }
  const response = antwoord as unknown as AuthenticationResponseJSON;
  const sleutel = await env.DB.prepare(
    "SELECT id, user_id, public_key, counter, transports FROM passkeys WHERE id = ?",
  )
    .bind(response.id)
    .first<SleutelRij>();
  if (!sleutel) {
    throw new HttpError(401, "Deze Face ID kent Panklaar niet. Koppel dit apparaat eerst met een koppellink.");
  }

  // De telefoon zegt bij welke gebruiker de sleutel hoort; dat moet kloppen.
  const handle = response.response?.userHandle;
  if (handle) {
    let eigenaar = "";
    try {
      eigenaar = new TextDecoder().decode(isoBase64URL.toBuffer(handle));
    } catch {
      eigenaar = "";
    }
    if (eigenaar !== sleutel.user_id) throw new HttpError(401, "Deze Face ID hoort bij iemand anders.");
  }

  let uitkomst;
  try {
    uitkomst = await verifyAuthenticationResponse({
      response,
      expectedChallenge: rij.challenge,
      expectedOrigin: rij.origin,
      expectedRPID: rij.rp_id,
      credential: {
        id: sleutel.id,
        publicKey: isoBase64URL.toBuffer(sleutel.public_key),
        counter: sleutel.counter,
        transports: leesTransports(sleutel.transports),
      },
      requireUserVerification: true,
    });
  } catch (err) {
    console.warn("Face ID-inlog geweigerd:", err instanceof Error ? err.message : String(err));
    throw new HttpError(401, "Inloggen met Face ID lukte niet. Probeer het nog eens.");
  }
  if (!uitkomst.verified) throw new HttpError(401, "Inloggen met Face ID lukte niet. Probeer het nog eens.");

  await env.DB.prepare("UPDATE passkeys SET counter = ?, last_used = ? WHERE id = ?")
    .bind(uitkomst.authenticationInfo.newCounter, Date.now(), sleutel.id)
    .run();
  return sleutel.user_id;
}

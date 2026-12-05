// Web-push (RFC 8291, aes128gcm) met VAPID (RFC 8292), alleen met WebCrypto.
// Het sleutelpaar maakt de server de eerste keer zelf en bewaart het in D1 (tabel settings);
// het komt nooit in de app of in de repo.
import type { Env } from "./env.ts";

const enc = new TextEncoder();
/** Een losse kopie als ArrayBuffer (WebCrypto en fetch willen dat). */
const ab = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;

export function b64url(b: Uint8Array | ArrayBuffer): string {
  const bytes = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function vanB64url(s: string): Uint8Array {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function samen(...delen: Uint8Array[]): Uint8Array {
  const uit = new Uint8Array(delen.reduce((n, d) => n + d.length, 0));
  let i = 0;
  for (const d of delen) {
    uit.set(d, i);
    i += d.length;
  }
  return uit;
}

async function hmac(sleutel: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", ab(sleutel), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, ab(data)));
}

/**
 * Versleutelt een bericht voor één abonnement. `zout` en `zenderSleutels` alleen meegeven in tests.
 */
export async function versleutel(
  bericht: Uint8Array,
  ontvangerPubliek: Uint8Array,
  auth: Uint8Array,
  zout: Uint8Array = crypto.getRandomValues(new Uint8Array(16)),
  zenderSleutels?: CryptoKeyPair,
): Promise<Uint8Array> {
  const zender = zenderSleutels ?? ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair);
  const zenderPubliek = new Uint8Array((await crypto.subtle.exportKey("raw", zender.publicKey)) as ArrayBuffer);
  const ontvanger = await crypto.subtle.importKey("raw", ab(ontvangerPubliek), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const gedeeld = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ontvanger } as unknown as SubtleCryptoDeriveKeyAlgorithm, zender.privateKey, 256));
  const prkSleutel = await hmac(auth, gedeeld);
  const ikm = await hmac(prkSleutel, samen(enc.encode("WebPush: info\0"), ontvangerPubliek, zenderPubliek, new Uint8Array([1])));
  const prk = await hmac(zout, ikm);
  const cek = (await hmac(prk, samen(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, samen(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const aes = await crypto.subtle.importKey("raw", ab(cek), "AES-GCM", false, ["encrypt"]);
  const geheim = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: ab(nonce) }, aes, ab(samen(bericht, new Uint8Array([2])))));
  const kop = new Uint8Array(21);
  kop.set(zout, 0);
  new DataView(kop.buffer).setUint32(16, 4096);
  kop[20] = 65;
  return samen(kop, zenderPubliek, geheim);
}

interface VapidSleutels {
  publiek: string;
  prive: JsonWebKey;
}

/** Het sleutelpaar voor meldingen; de eerste keer maakt de server het zelf. */
export async function vapid(env: Env): Promise<VapidSleutels> {
  const rij = await env.DB.prepare("SELECT value FROM settings WHERE key = 'vapid'").first<{ value: string }>();
  if (rij) return JSON.parse(rij.value) as VapidSleutels;
  const paar = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const nieuw: VapidSleutels = {
    publiek: b64url((await crypto.subtle.exportKey("raw", paar.publicKey)) as ArrayBuffer),
    prive: (await crypto.subtle.exportKey("jwk", paar.privateKey)) as JsonWebKey,
  };
  // Twee verzoeken tegelijk: de eerste wint, en iedereen gebruikt daarna die.
  await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid', ?)").bind(JSON.stringify(nieuw)).run();
  const echt = await env.DB.prepare("SELECT value FROM settings WHERE key = 'vapid'").first<{ value: string }>();
  return JSON.parse(echt?.value ?? JSON.stringify(nieuw)) as VapidSleutels;
}

async function vapidKop(sleutels: VapidSleutels, endpoint: string, van: string): Promise<string> {
  const kop = b64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64url(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `mailto:${van}` })));
  const sleutel = await crypto.subtle.importKey("jwk", sleutels.prive, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const handtekening = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sleutel, ab(enc.encode(`${kop}.${claims}`)));
  return `vapid t=${kop}.${claims}.${b64url(handtekening)}, k=${sleutels.publiek}`;
}

/** Alleen de bekende push-diensten; nooit een willekeurig adres (anders kan de server overal heen worden gestuurd). */
export function toegestaanEindpunt(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  const h = url.hostname.toLowerCase();
  return (
    h === "web.push.apple.com" ||
    h.endsWith(".push.apple.com") ||
    h === "fcm.googleapis.com" ||
    h === "updates.push.services.mozilla.com" ||
    h.endsWith(".notify.windows.com")
  );
}

export interface Abonnement {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Stuurt een melding. Geeft "weg" terug als het abonnement niet meer bestaat (dan wissen). */
export async function stuurMelding(env: Env, abon: Abonnement, data: { titel: string; tekst: string }): Promise<"ok" | "weg" | "fout"> {
  if (!toegestaanEindpunt(abon.endpoint)) return "weg";
  const sleutels = await vapid(env);
  const body = await versleutel(enc.encode(JSON.stringify(data)), vanB64url(abon.p256dh), vanB64url(abon.auth));
  const antwoord = await fetch(abon.endpoint, {
    method: "POST",
    // Nooit doorgestuurd worden naar een ander adres.
    redirect: "manual",
    headers: {
      Authorization: await vapidKop(sleutels, abon.endpoint, env.MAIL_VAN ?? "panklaar@djez.app"),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "600",
      Urgency: "high",
    },
    body: ab(body),
  });
  if (antwoord.status === 404 || antwoord.status === 410) return "weg";
  return antwoord.ok ? "ok" : "fout";
}

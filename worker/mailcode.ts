// Alles rond de mailcode dat niets met Cloudflare zelf te maken heeft (goed te testen).
import { safeEqual, sha256Hex } from "./crypto.ts";

export const CODE_MINUTEN = 10;
export const MAX_POGINGEN = 5;
/** Hooguit zoveel codes per gebruiker per kwartier, tegen een volle mailbox. */
export const MAX_CODES_PER_KWARTIER = 3;

export type Doel = "login" | "confirm";

/** Een mailadres netjes maken: kleine letters, zonder spaties. Null als het geen bruikbaar adres is. */
export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email)) {
    return null;
  }
  if (email.startsWith(".") || email.includes("..") || email.split("@")[0]!.endsWith(".")) return null;
  return email;
}

/** Zes cijfers, eerlijk verdeeld (geen voorkeur voor lage getallen). */
export function maakCode(): string {
  const grens = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  const getal = new Uint32Array(1);
  do {
    crypto.getRandomValues(getal);
  } while (getal[0]! >= grens);
  return String(getal[0]! % 1_000_000).padStart(6, "0");
}

/** Alleen de hash van de code gaat de database in, gekoppeld aan deze ene poging. */
export function codeHash(poging: string, code: string): Promise<string> {
  return sha256Hex(`${poging}:${code}`);
}

export async function codeKlopt(poging: string, code: string, hash: string): Promise<boolean> {
  return safeEqual(await codeHash(poging, code), hash);
}

/** Alleen cijfers; spaties of streepjes die iemand meetypt, vallen weg. */
export function cleanCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

function veilig(tekst: string): string {
  return tekst.replace(/[&<>"']/g, (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[t]!);
}

export interface MailInhoud {
  subject: string;
  text: string;
  html: string;
}

/** De mail met de code, in gewone tekst en in de Panklaar-stijl. */
export function mailInhoud(naam: string, code: string, doel: Doel): MailInhoud {
  const waarvoor =
    doel === "login" ? "Je code om in te loggen bij Panklaar is:" : "Met deze code bevestig je je mailadres bij Panklaar:";
  const subject = doel === "login" ? `${code} is je inlogcode voor Panklaar` : `${code} is je code om je mailadres te bevestigen`;
  const text = [
    `Hoi ${naam},`,
    "",
    waarvoor,
    "",
    code,
    "",
    `De code werkt ${CODE_MINUTEN} minuten en maar één keer.`,
    "Heb je niet om een code gevraagd? Dan kun je deze mail gewoon negeren.",
    "",
    "Groet,",
    "Panklaar",
  ].join("\n");
  const html = `<!doctype html><html lang="nl"><body style="margin:0;padding:0;background:#efe9dd;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe9dd;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#e7ded0;border:2px solid #b8a98f;border-radius:22px;">
<tr><td style="padding:28px 28px 26px;font-family:Georgia,'Times New Roman',serif;color:#3a302a;font-size:17px;line-height:1.5;">
<p style="margin:0 0 6px;font-size:26px;font-weight:bold;">Hoi ${veilig(naam)},</p>
<p style="margin:0 0 18px;color:#7a6c5e;">${waarvoor}</p>
<p style="margin:0 0 18px;font-size:40px;font-weight:bold;letter-spacing:10px;font-family:'Courier New',monospace;color:#3a302a;">${code}</p>
<p style="margin:0 0 6px;">De code werkt ${CODE_MINUTEN} minuten en maar één keer.</p>
<p style="margin:0 0 22px;color:#7a6c5e;font-size:15px;">Heb je niet om een code gevraagd? Dan kun je deze mail gewoon negeren.</p>
<p style="margin:0;">Groet,<br>Panklaar</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
  return { subject, text, html };
}

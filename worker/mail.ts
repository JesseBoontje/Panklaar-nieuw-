import type { Env } from "./env.ts";
import { HttpError } from "./http.ts";
import { type Doel, mailInhoud } from "./mailcode.ts";

/** Stuurt de code. Op het gratis plan lukt dat alleen naar adressen die in Cloudflare bevestigd zijn. */
export async function stuurCode(env: Env, aan: string, naam: string, code: string, doel: Doel): Promise<void> {
  if (!env.MAIL || !env.MAIL_VAN) throw new HttpError(503, "Mail versturen is nog niet ingesteld.");
  const inhoud = mailInhoud(naam, code, doel);
  try {
    await env.MAIL.send({ from: { name: "Panklaar", email: env.MAIL_VAN }, to: aan, ...inhoud });
  } catch (err) {
    console.warn("Mail versturen mislukt:", err instanceof Error ? err.message : String(err));
    throw new HttpError(
      502,
      "Panklaar kon geen mail naar dit adres sturen. Is het adres al bevestigd? Probeer het later nog eens.",
    );
  }
}

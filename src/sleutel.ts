import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import type { Ik, Uitdaging } from "../shared/api.ts";
import { ApiFout, stuur } from "./api.ts";

export function kanFaceId(): boolean {
  return browserSupportsWebAuthn();
}

/** De eerste keer: naam en huis kiezen en meteen Face ID instellen. */
export async function inrichten(code: string, naam: string, huis: string): Promise<Ik> {
  const { uitdaging, opties } = await stuur<Uitdaging<PublicKeyCredentialCreationOptionsJSON>>(
    "/api/inrichten/opties",
    { code, naam, huis },
  );
  const antwoord = await startRegistration({ optionsJSON: opties });
  const { ik } = await stuur<{ ik: Ik }>("/api/inrichten/klaar", { uitdaging, antwoord });
  return ik;
}

/** Face ID toevoegen op dit apparaat, voor wie al is ingelogd. */
export async function nieuweSleutel(): Promise<void> {
  const { uitdaging, opties } = await stuur<Uitdaging<PublicKeyCredentialCreationOptionsJSON>>(
    "/api/sleutels/nieuw/opties",
  );
  const antwoord = await startRegistration({ optionsJSON: opties });
  await stuur("/api/sleutels/nieuw/klaar", { uitdaging, antwoord });
}

// De uitdaging voor inloggen ligt alvast klaar, zodat Face ID direct na de tik start.
const VERS_MS = 4 * 60_000;
let klaar: { tijd: number; data: Uitdaging<PublicKeyCredentialRequestOptionsJSON> } | null = null;

function haalInlogUitdaging(): Promise<Uitdaging<PublicKeyCredentialRequestOptionsJSON>> {
  return stuur<Uitdaging<PublicKeyCredentialRequestOptionsJSON>>("/api/inloggen/opties");
}

export async function bereidInloggenVoor(): Promise<void> {
  try {
    klaar = { tijd: Date.now(), data: await haalInlogUitdaging() };
  } catch {
    klaar = null;
  }
}

export async function inloggen(): Promise<Ik> {
  const voorraad = klaar && Date.now() - klaar.tijd < VERS_MS ? klaar.data : null;
  klaar = null;
  const { uitdaging, opties } = voorraad ?? (await haalInlogUitdaging());
  const antwoord = await startAuthentication({ optionsJSON: opties });
  const { ik } = await stuur<{ ik: Ik }>("/api/inloggen/klaar", { uitdaging, antwoord });
  return ik;
}

/** Een begrijpelijke zin bij elke fout rond Face ID. */
export function foutTekst(err: unknown, wat: "inloggen" | "instellen"): string {
  if (err instanceof ApiFout) return err.message;
  const fout = err as { name?: unknown; code?: unknown } | null;
  const naam = typeof fout?.name === "string" ? fout.name : "";
  if (naam === "InvalidStateError" || fout?.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
    return "Dit apparaat is al gekoppeld aan Panklaar.";
  }
  if (naam === "NotAllowedError" || naam === "AbortError") {
    return wat === "inloggen"
      ? "Inloggen is gestopt. Tik nog een keer op de knop om het opnieuw te proberen."
      : "Instellen is gestopt. Tik nog een keer op de knop om het opnieuw te proberen.";
  }
  if (naam === "SecurityError") return "Inloggen werkt alleen op het echte adres van Panklaar.";
  if (naam === "NotSupportedError") return "Dit apparaat kan geen toegangssleutel voor Panklaar maken.";
  return "Dat lukte niet. Probeer het nog eens.";
}

/** Een uitnodiging aannemen: naam kiezen en meteen Face ID instellen. Daarna ben je huisgenoot. */
export async function uitnodigingAannemen(code: string, naam: string): Promise<Ik> {
  const { uitdaging, opties } = await stuur<Uitdaging<PublicKeyCredentialCreationOptionsJSON>>(
    "/api/uitnodiging/opties",
    { code, naam },
  );
  const antwoord = await startRegistration({ optionsJSON: opties });
  const { ik } = await stuur<{ ik: Ik }>("/api/uitnodiging/klaar", { uitdaging, antwoord });
  return ik;
}

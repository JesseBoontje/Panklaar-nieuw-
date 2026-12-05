import type { Fout } from "../shared/api.ts";

export class ApiFout extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function verzoek<T>(pad: string, init?: RequestInit): Promise<T> {
  let antwoord: Response;
  try {
    antwoord = await fetch(pad, { credentials: "same-origin", ...init });
  } catch {
    throw new ApiFout(0, "Geen verbinding met Panklaar. Controleer je internet en probeer het nog eens.");
  }
  let data: unknown = null;
  try {
    data = await antwoord.json();
  } catch {
    data = null;
  }
  if (!antwoord.ok) {
    const fout = (data as Partial<Fout> | null)?.fout;
    throw new ApiFout(antwoord.status, typeof fout === "string" ? fout : "Er ging iets mis bij Panklaar. Probeer het zo nog eens.");
  }
  return data as T;
}

export function haal<T>(pad: string): Promise<T> {
  return verzoek<T>(pad);
}

export function stuur<T>(pad: string, body: unknown = {}): Promise<T> {
  return verzoek<T>(pad, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function zet<T>(pad: string, body: unknown = {}): Promise<T> {
  return verzoek<T>(pad, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function wis<T>(pad: string): Promise<T> {
  return verzoek<T>(pad, { method: "DELETE" });
}

const KOPIE = "panklaar:kopie:";
let eigenaar = "";

/** Kopieën staan per gebruiker, zodat iemand anders op dit apparaat nooit jouw kopie ziet. */
export function zetKopieEigenaar(id: string): void {
  eigenaar = id;
}

/**
 * Haalt iets op en bewaart een kopie op dit apparaat. Zonder bereik (keuken, kelder) komt de kopie terug,
 * zodat recepten en de kookstand blijven werken. Uitloggen wist de kopieën.
 */
export async function haalMetKopie<T>(pad: string): Promise<T> {
  try {
    const data = await haal<T>(pad);
    try {
      if (eigenaar) localStorage.setItem(`${KOPIE}${eigenaar}:${pad}`, JSON.stringify(data));
    } catch {
      // opslag vol: dan alleen online
    }
    return data;
  } catch (err) {
    if (err instanceof ApiFout && err.status === 0) {
      const kopie = (() => {
        try {
          return eigenaar ? localStorage.getItem(`${KOPIE}${eigenaar}:${pad}`) : null;
        } catch {
          return null;
        }
      })();
      if (kopie) return JSON.parse(kopie) as T;
    }
    throw err;
  }
}

export function wisKopieen(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(KOPIE) || k === "panklaar:timers") localStorage.removeItem(k);
  } catch {
    // niets te wissen
  }
}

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

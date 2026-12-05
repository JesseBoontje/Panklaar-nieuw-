import type { Recept } from "../shared/api.ts";
import { ApiFout } from "./api.ts";

const MAX_KANT = 1600;

/**
 * Maakt van elke foto die de iPhone kan tonen (ook HEIC) een JPEG van hooguit 1600 pixels breed of hoog.
 * Zo is hij klein genoeg om te versturen en kan de server hem altijd lezen.
 */
export async function naarJpeg(bestand: File): Promise<Blob> {
  const adres = URL.createObjectURL(bestand);
  try {
    const plaatje = new Image();
    plaatje.decoding = "async";
    plaatje.src = adres;
    await plaatje.decode();
    const schaal = Math.min(1, MAX_KANT / Math.max(plaatje.naturalWidth, plaatje.naturalHeight));
    const doek = document.createElement("canvas");
    doek.width = Math.max(1, Math.round(plaatje.naturalWidth * schaal));
    doek.height = Math.max(1, Math.round(plaatje.naturalHeight * schaal));
    const pen = doek.getContext("2d");
    if (!pen) throw new Error("geen canvas");
    pen.drawImage(plaatje, 0, 0, doek.width, doek.height);
    return await new Promise<Blob>((klaar, mis) =>
      doek.toBlob((b) => (b ? klaar(b) : mis(new Error("geen jpeg"))), "image/jpeg", 0.85),
    );
  } finally {
    URL.revokeObjectURL(adres);
  }
}

/** Stuurt de foto naar de server en geeft het bijgewerkte recept terug. */
export async function stuurFoto(id: string, bestand: File): Promise<Recept> {
  let jpeg: Blob;
  try {
    jpeg = await naarJpeg(bestand);
  } catch {
    throw new ApiFout(0, "Deze foto kan Panklaar niet openen. Kies een andere.");
  }
  let antwoord: Response;
  try {
    antwoord = await fetch(`/api/recepten/${id}/foto`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "image/jpeg" },
      body: jpeg,
    });
  } catch {
    throw new ApiFout(0, "Geen verbinding. Probeer het nog eens.");
  }
  const data = (await antwoord.json().catch(() => null)) as { recept?: Recept; fout?: string } | null;
  if (!antwoord.ok || !data?.recept) throw new ApiFout(antwoord.status, data?.fout ?? "De foto bewaren lukte niet.");
  return data.recept;
}

export function fotoAdres(id: string, versie: string): string {
  return `/api/recepten/${id}/foto?v=${encodeURIComponent(versie)}`;
}

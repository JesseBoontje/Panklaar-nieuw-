// Boodschappen optellen: hetzelfde ingrediënt komt één keer op de lijst, met de hoeveelheden bij elkaar.
// Overgenomen uit addToList van de oude Panklaar (app.js v42); hier zonder opslag, zodat app en server hem delen.
import { fmtIng, ingKey, parseIng } from "./ingredient.ts";

export interface Boodschap {
  tekst: string;
  /** Voor welk gerecht, "Meerdere gerechten", of "". */
  gerecht: string;
  gedaan: boolean;
}

export const MEERDERE = "Meerdere gerechten";

/** Geeft een nieuwe lijst terug; de oude lijst blijft ongewijzigd. */
export function telOp(lijst: readonly Boodschap[], regels: readonly string[], gerecht = ""): Boodschap[] {
  const uit = lijst.map((b) => ({ ...b }));
  for (const t of regels) {
    const clean = String(t).trim();
    if (!clean) continue;
    const p = parseIng(clean);
    const sleutel = ingKey(clean);
    // Hetzelfde ingrediënt al open op de lijst? Tel de hoeveelheid erbij op.
    const hit = uit.find((b) => !b.gedaan && ingKey(b.tekst) === sleutel);
    if (hit) {
      const h = parseIng(hit.tekst);
      if (h.qty != null && p.qty != null) hit.tekst = fmtIng(h.qty + p.qty, h.unit || p.unit, h.name || p.name);
      // Uit een tweede gerecht? Dan hoort hij nergens meer specifiek bij.
      if (gerecht && hit.gerecht && hit.gerecht !== gerecht) hit.gerecht = MEERDERE;
      else if (gerecht && !hit.gerecht) hit.gerecht = gerecht;
      continue; // zonder hoeveelheid: staat er al, niets toe te voegen
    }
    uit.push({ tekst: clean, gerecht, gedaan: false });
  }
  return uit;
}

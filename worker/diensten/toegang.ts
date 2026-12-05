// Wie mag wat. Deze regels staan alleen hier; elke dienst vraagt het hier na.
//
// P1 (nu): alleen het huis.
// - Iedereen ziet alleen zijn eigen huis. Een ander huis bestaat voor hem niet (altijd 404, nooit 403).
// - Alleen de eigenaar mag huisgenoten uitnodigen en verwijderen.
// - Wie uit het huis is gehaald (users.removed_at), kan nergens meer bij: elke inlog kijkt daarnaar (session.ts).
//
// Recepten (B2): 'house' ziet en bewerkt het hele huis, 'private' alleen de maker. Alleen de maker zet een recept privé of huis.
// Gezinsleden en hun regels: het hele huis, nooit daarbuiten, en nooit naar Frits.

import { HttpError } from "../http.ts";
import type { Wie } from "../session.ts";

export interface Voorwaarde {
  sql: string;
  params: (string | number)[];
}

/** SQL-voorwaarde: alleen rijen uit het huis van deze gebruiker. `t` is de alias van de tabel. */
export function eigenHuis(wie: Wie, t: string): Voorwaarde {
  return { sql: `(${t}.household_id = ?)`, params: [wie.huis] };
}

/** Niet te zien of niet te vinden: altijd 404, zodat niet uitlekt dat iets bestaat. */
export function nietGevonden(): HttpError {
  return new HttpError(404, "Dit bestaat niet (meer), of het is niet van jou.");
}

/** Alleen de eigenaar van het huis. */
export function eisEigenaarVanHuis(wie: Wie, wat: string): void {
  if (wie.rol === "owner") return;
  throw new HttpError(403, `Alleen de eigenaar van het huis kan ${wat}.`);
}

/** SQL-voorwaarde: recepten die deze gebruiker mag zien (eigen huis; privé alleen van zichzelf), niet gewist. */
export function zichtbaarRecept(wie: Wie, t: string): Voorwaarde {
  return {
    sql: `(${t}.household_id = ? AND ${t}.deleted_at IS NULL AND (${t}.visibility = 'house' OR ${t}.owner_id = ?))`,
    params: [wie.huis, wie.id],
  };
}

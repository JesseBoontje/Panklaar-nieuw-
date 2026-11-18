// Afspraken tussen de app (src/) en de server (worker/). Alleen types, geen code.

export type Rol = "eigenaar" | "lid";

export interface Ik {
  id: string;
  naam: string;
  rol: Rol;
  /** Naam van het huis, bijvoorbeeld "Thuis". */
  huis: string;
  /** Bevestigd mailadres voor inlogcodes, of null. */
  email: string | null;
}

export interface Status {
  /** Is Panklaar al ingericht (bestaat er minstens één gebruiker)? */
  ingericht: boolean;
  /** De ingelogde gebruiker, of null. */
  ik: Ik | null;
}

export interface Uitdaging<T> {
  uitdaging: string;
  opties: T;
}

export interface Poging {
  poging: string;
}

export interface Koppellink {
  link: string;
  /** Tijdstip (ms) waarop de link niet meer werkt. */
  verloopt: number;
}

export interface Sleutel {
  id: string;
  /** Waar de sleutel is gemaakt, bijvoorbeeld "iPhone". */
  apparaat: string;
  /** Gesynchroniseerd via bijvoorbeeld de iCloud-sleutelhanger. */
  gesynchroniseerd: boolean;
  gemaakt: number;
  laatstGebruikt: number | null;
}

export interface Huisgenoot {
  id: string;
  naam: string;
  rol: Rol;
  ikZelf: boolean;
}

export interface Uitnodiging {
  link: string;
  /** Tijdstip (ms) waarop de link niet meer werkt. */
  verloopt: number;
}

export interface UitnodigingInfo {
  huis: string;
  van: string;
}

export interface Fout {
  fout: string;
}

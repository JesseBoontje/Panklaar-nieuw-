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

export const SOORTEN = ["ontbijt", "lunch", "lunch to go", "diner", "bijgerecht", "zoet"] as const;
export type Soort = (typeof SOORTEN)[number];
export const NIVEAUS = ["makkelijk", "gemiddeld", "uitdagend"] as const;
export type Niveau = (typeof NIVEAUS)[number];
export type Zichtbaar = "house" | "private";

/** Wat je invult bij een recept. */
export interface ReceptInvoer {
  naam: string;
  soort: Soort;
  minuten: number | null;
  porties: number;
  niveau: Niveau;
  uitleg: string;
  ingredienten: string[];
  stappen: string[];
  zichtbaar: Zichtbaar;
}

export interface Recept extends ReceptInvoer {
  id: string;
  revisie: number;
  /** Mag ik dit recept bewerken en wissen? */
  magBewerken: boolean;
  /** Mag ik dit recept privé of huis maken (alleen de maker)? */
  benMaker: boolean;
  maker: string;
  bijgewerkt: number;
  /** Versie van de foto (voor de cache), of null zonder foto. Foto zelf: /api/recepten/<id>/foto?v=<versie>. */
  foto: string | null;
}

/** Kort, voor de lijst. */
export interface ReceptKaart {
  id: string;
  naam: string;
  soort: Soort;
  minuten: number | null;
  porties: number;
  zichtbaar: Zichtbaar;
  bijgewerkt: number;
  foto: string | null;
}

/** B7: wat een app (Claude) wil bij het koppelen. */
export interface KoppelVerzoek {
  /** Naam van de app zoals die zichzelf noemt (bijvoorbeeld "Claude"). */
  app: string;
  lezen: boolean;
  schrijven: boolean;
  /** Waar het daarna heen gaat (de host van het terugadres), bijvoorbeeld "claude.ai". */
  terugNaar: string;
  /** true als dat Claude zelf is. */
  vertrouwd: boolean;
}

/** B7: een gekoppelde app in Jij. */
export interface Koppeling {
  id: string;
  app: string;
  schrijven: boolean;
  /** Tijdstip (ms) van koppelen. */
  sinds: number;
}

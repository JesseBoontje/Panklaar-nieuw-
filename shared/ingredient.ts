// Ingrediënten lezen, netjes schrijven en omrekenen. Overgenomen uit de oude Panklaar (app.js v42).
// Nieuw (6 dec, wens Jesse): slim omrekenen. Niet alles gaat keer het aantal personen:
// vast (laurier, snufje) blijft, kruiden en bakvet gaan minder hard (met ±), hele stuks worden afgerond.
// Gebruikt door app en server.

export interface Ingredient {
  /** Hoeveelheid, of null als er geen getal vooraan staat ("peper en zout"). */
  qty: number | null;
  /** Eenheid uit UNITS, kleine letters, of "". */
  unit: string;
  name: string;
}

export const UNITS = [
  "g", "gr", "gram", "kg", "ml", "cl", "dl", "l", "liter", "el", "tl", "eetlepel", "theelepel",
  "teen", "tenen", "stuk", "stuks", "blik", "blikje", "pak", "pakje", "bosje", "plak", "plakken", "snufje", "snufjes",
  // Erbij (6 dec, keuring slim omrekenen): meervouden en verpakkingen, zodat het product zelf zijn getal houdt.
  "blikken", "blikjes", "pakken", "pakjes", "bosjes", "snuf", "teentje", "teentjes", "zak", "zakken", "zakje", "zakjes",
  "pot", "potten", "potje", "potjes", "fles", "flessen", "kopje", "kopjes", "takje", "takjes", "stukje", "stukjes", "cm",
];

/** Eenheid in enkelvoud, zodat "2 tenen" en "1 teen" (en "snuf" en "snufje") samen optellen. */
const EENHEID_ENKEL: Record<string, string> = {
  tenen: "teen", teentje: "teen", teentjes: "teen", stuks: "stuk", blikken: "blik", blikjes: "blikje", pakken: "pak",
  pakjes: "pakje", bosjes: "bosje", plakken: "plak", snufjes: "snufje", snuf: "snufje", zakken: "zak", zakjes: "zakje",
  potten: "pot", potjes: "potje", flessen: "fles", kopjes: "kopje", takjes: "takje", stukjes: "stukje", gr: "g", gram: "g", liter: "l",
};
export const enkeleEenheid = (u: string): string => EENHEID_ENKEL[u] ?? u;

/** 1,5 → "1,5" · 2,0 → "2". Hooguit één cijfer achter de komma. */
export function fmtNum(n: number): string {
  const r = Math.round(n * 100) / 100;
  if (Math.abs(r - Math.round(r)) < 0.01) return String(Math.round(r));
  return String(Math.round(r * 10) / 10).replace(".", ",");
}

/** "300 g pasta" → {qty: 300, unit: "g", name: "pasta"} · "1/2 citroen" → {qty: 0.5, …} · "olijfolie" → {qty: null, …} */
export function parseIng(text: string): Ingredient {
  // "± 3 tenen" of "ca. 200 g" (omgerekend, of zo geschreven): het getal telt gewoon.
  const raw = String(text).trim().replace(/^(±|\+\/-|ca\.?|circa|ongeveer)\s*/i, "");
  const m = raw.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?\s*(.*)$/);
  if (!m?.[1]) return { qty: null, unit: "", name: raw };
  let qty = parseFloat(m[1].replace(",", "."));
  if (m[2]) {
    const deler = parseFloat(m[2]);
    if (!deler) return { qty: null, unit: "", name: raw };
    qty /= deler;
  }
  let rest = (m[3] ?? "").trim();
  let unit = "";
  const w = rest.split(/\s+/);
  const eerste = (w[0] ?? "").toLowerCase().replace(/\.$/, "");
  if (w.length > 1 && UNITS.includes(eerste)) {
    unit = eerste;
    rest = w.slice(1).join(" ");
  }
  return { qty, unit, name: rest.trim() };
}

export function fmtIng(qty: number | null, unit: string, name: string): string {
  if (qty == null) return name;
  // Bij een heel getal boven 1: meervoud ("2 uien", "2 snufjes").
  return `${fmtNum(qty)}${passendGetal(`${unit ? ` ${unit}` : ""} ${name}`, 1, Math.round(qty * 100) / 100)}`.trim();
}

/** Meervoud licht gladstrijken, zodat "courgettes" en "courgette" samenvallen. */
/** Onregelmatige meervouden (meervoud → enkelvoud). */
const MEERVOUD: Record<string, string> = {
  uien: "ui",
  eieren: "ei",
  tenen: "teen",
  blikken: "blik",
  plakken: "plak",
  kippen: "kip",
  tomaten: "tomaat",
  citroenen: "citroen",
  limoenen: "limoen",
  sjalotten: "sjalot",
  "paprika's": "paprika",
  "avocado's": "avocado",
  "mango's": "mango",
  aardappelen: "aardappel",
  kippenpoten: "kippenpoot",
  kippendijen: "kippendij",
  rookworsten: "rookworst",
  worsten: "worst",
  zakken: "zak",
  potten: "pot",
  flessen: "fles",
};
const ENKELVOUD: Record<string, string> = Object.fromEntries(Object.entries(MEERVOUD).map(([m, e]) => [e, m]));
/** Hetzelfde onder een andere naam (voor optellen en voorraad). */
const ZELFDE: Record<string, string> = { "parmezaanse kaas": "parmezaan", "geraspte parmezaan": "parmezaan", parmigiano: "parmezaan", "parmigiano reggiano": "parmezaan" };

/** Meervoud licht gladstrijken, zodat "courgettes" en "courgette" (en "uien" en "ui") samenvallen. */
export function normName(n: string): string {
  let x = String(n).toLowerCase().trim().replace(/\s+/g, " ");
  x = ZELFDE[x] ?? x;
  const [eerste = "", ...rest] = x.split(" ");
  if (MEERVOUD[eerste]) return [MEERVOUD[eerste], ...rest].join(" ");
  if (x.length > 4 && x.endsWith("s")) x = x.slice(0, -1);
  return x;
}

/** Eén woord in enkelvoud of meervoud. */
export function woordGetal(woord: string, meervoud: boolean): string {
  const laag = woord.toLowerCase();
  if (meervoud) {
    if (ENKELVOUD[laag]) return ENKELVOUD[laag];
    if (/(je|e|el|er|em)$/.test(laag) && laag.length > 2) return `${woord}s`; // snufje, courgette, wortel, peper
    return woord;
  }
  if (MEERVOUD[laag]) return MEERVOUD[laag];
  if (laag.endsWith("'s")) return woord.slice(0, -2); // paprika's
  // "kipfilets", "wortels", "courgettes", "spruitjes"; niet "kaas" of "ananas" (klinker voor de s).
  if (laag.length > 4 && /[^aeiouys]s$|es$/.test(laag)) return woord.slice(0, -1);
  return woord;
}

/**
 * Het hoofdwoord in enkelvoud of meervoud zetten, passend bij de nieuwe hoeveelheid ("2 courgettes" × ½ → "1 courgette").
 * Is het eerste woord een eenheid (teen, snufje, bosje), dan die; anders het laatste woord voor haakjes of komma
 * ("1 grote ui" → "2 grote uien", niet "2 grotes ui").
 */
export function passendGetal(rest: string, oud: number, nieuw: number): string {
  let meervoud: boolean;
  if (oud > 1 && nieuw <= 1) meervoud = false;
  else if (oud <= 1 && nieuw > 1 && Number.isInteger(nieuw)) meervoud = true;
  else return rest;
  const eerste = /^(\s*)(\S+)/.exec(rest);
  if (!eerste?.[2]) return rest;
  const eenheid = eerste[2].toLowerCase();
  if (UNITS.includes(eenheid) || MEERVOUD[eenheid] === "teen" || eenheid === "blikken") {
    return `${eerste[1]}${woordGetal(eerste[2], meervoud)}${rest.slice(eerste[0].length)}`;
  }
  const knip = rest.search(/[(,]/);
  const kern = knip >= 0 ? rest.slice(0, knip) : rest;
  const staart = knip >= 0 ? rest.slice(knip) : "";
  const laatste = /(\S+)(\s*)$/.exec(kern);
  if (!laatste?.[1]) return rest;
  return `${kern.slice(0, laatste.index)}${woordGetal(laatste[1], meervoud)}${laatste[2]}${staart}`;
}

/** Sleutel om hetzelfde ingrediënt te herkennen: naam en eenheid. */
export function ingKey(text: string): string {
  const p = parseIng(text);
  return `${normName(p.name)}|${enkeleEenheid(p.unit)}`;
}

/** Hoe een ingrediënt meegaat met het aantal personen. */
export type Omreken = "vast" | "kruid" | "heel" | "gewoon";

const VAST = /\b(snuf\w*|laurier\w*|kaneelstok\w*|steranijs|kruidnagel\w*|vanillestok\w*)\b|naar smaak|scheut/i;
const KRUID =
  /\b(zout|zeezout|peper|pepers|chili|chilipepers?|cayenne|cayennepeper|sambal|kerrie|curry|komijn|kurkuma|gember|knoflook|nootmuskaat|kaneel|tijm|oregano|rozemarijn|harissa|sriracha|tabasco|piment|korianderzaad|venkelzaad|paprikapoeder|(?:chili|kerrie|curry|gember|knoflook|komijn|uien|cayenne)(?:poeder|vlokken))\b/i;
const VET = /\b(\w*olie|\w*boter)\b/i;
const LEPELS = ["el", "tl", "eetlepel", "theelepel"];
const STUKS = ["teen", "stuk", "blik", "blikje", "pak", "pakje", "bosje", "plak", "zak", "zakje", "pot", "potje", "fles", "stukje", "takje"];
const VERPAKKING = ["blik", "blikje", "pak", "pakje", "zak", "zakje", "pot", "potje", "fles"];
/** Hier is een halve gewoon (een halve citroen, een halve paprika). */
const HALF_GOED = /\b(citroen|limoen|sinaasappel|avocado|paprika|courgette|aubergine|komkommer|\w*kool|broccoli|rookworst)\w*/i;
const EI = /\b(ei|eieren|eidooier\w*|eiwit\w*)\b/i;

/** Welke regel geldt voor dit ingrediënt. */
export function omrekenSoort(p: Ingredient): Omreken {
  if (p.qty == null) return "gewoon";
  const unit = enkeleEenheid(p.unit);
  if (unit === "snufje" || VAST.test(`${p.unit} ${p.name}`)) return "vast";
  // Kruiden alleen in kleine hoeveelheden (lepels, tenen, stuks, een paar gram): 1 kg zout voor een zoutkorst gaat gewoon mee.
  const klein = !unit || LEPELS.includes(unit) || STUKS.includes(unit) || unit === "cm" || (["g", "ml"].includes(unit) && (p.qty ?? 0) <= 30);
  if ((KRUID.test(p.name) && klein) || (VET.test(p.name) && LEPELS.includes(unit))) return "kruid";
  // Met een gewicht tussen haakjes ("2 kipfilets (300 g)"): het gewicht rekent precies mee, het aantal op een halve.
  if (/\(\s*\d/.test(p.name)) return "gewoon";
  if (!unit || STUKS.includes(unit)) return "heel";
  return "gewoon";
}

const opHalf = (q: number) => Math.round(q * 2) / 2;

/**
 * De nieuwe hoeveelheid volgens de regel. ongeveer = minder hard omgerekend (de app zet er ± voor: proef zelf).
 * lijst = voor de boodschappenlijst: stuks op een halve (ze tellen daarna op), geen ±.
 */
export function nieuweHoeveelheid(
  qty: number,
  p: Pick<Ingredient, "unit" | "name">,
  soort: Omreken,
  factor: number,
  lijst = false,
): { q: number; ongeveer: boolean; eenheid?: string } {
  const e = { unit: enkeleEenheid(p.unit), name: p.name };
  const uit = rekenUit(qty, e, soort, factor, lijst);
  return { ...uit, ...netjesGewicht(uit.q, e.unit) };
}

/** Gram en milliliter: hele getallen, boven de 100 op 5. Onder 1 kg of 1 liter: in gram of milliliter. */
function netjesGewicht(q: number, unit: string): { q: number; eenheid?: string } {
  let eenheid: string | undefined;
  let waarde = q;
  if (unit === "kg" && waarde < 1) [waarde, eenheid] = [waarde * 1000, "g"];
  if ((unit === "l" || unit === "liter") && waarde < 1) [waarde, eenheid] = [waarde * 1000, "ml"];
  if (["g", "gr", "gram", "ml"].includes(eenheid ?? unit)) {
    if (waarde >= 100) waarde = Math.round(waarde / 5) * 5;
    else if (waarde >= 10) waarde = Math.round(waarde);
    // 1800 ml → 1,8 l, 1500 g → 1,5 kg; 1350 ml blijft (anders zou het 1,4 l worden).
    if (waarde >= 1000 && waarde % 100 === 0) [waarde, eenheid] = [waarde / 1000, (eenheid ?? unit) === "ml" ? "l" : "kg"];
  }
  return eenheid ? { q: waarde, eenheid } : { q: waarde };
}

function rekenUit(qty: number, p: Pick<Ingredient, "unit" | "name">, soort: Omreken, factor: number, lijst: boolean): { q: number; ongeveer: boolean } {
  if (soort === "vast") return { q: qty, ongeveer: false };
  if (soort === "kruid") {
    const groter = factor > 1;
    const q = groter ? qty * factor ** 0.75 : qty * factor;
    const ongeveer = groter && !lijst;
    if (LEPELS.includes(p.unit)) return { q: Math.max(0.5, opHalf(q)), ongeveer };
    if (!p.unit || STUKS.includes(p.unit) || p.unit === "cm") return { q: Math.max(1, Math.round(q)), ongeveer };
    return { q, ongeveer };
  }
  if (soort === "heel") {
    const q = qty * factor;
    if (EI.test(p.name)) return { q: Math.max(1, Math.round(q)), ongeveer: false };
    // Boodschappenlijst: op een halve, zodat twee halve citroenen uit twee gerechten samen 1 citroen worden.
    if (lijst) return { q: Math.max(0.5, opHalf(q)), ongeveer: false };
    if (q < 1) return { q: Math.max(0.5, opHalf(q)), ongeveer: false };
    if (HALF_GOED.test(p.name) || VERPAKKING.includes(p.unit)) return { q: opHalf(q), ongeveer: false };
    return { q: Math.round(q), ongeveer: false };
  }
  const q = qty * factor;
  if (LEPELS.includes(p.unit) && q >= 1) return { q: opHalf(q), ongeveer: false };
  // Met een gewicht tussen haakjes: het aantal stuks op een halve ("0,3 ui (38 g)" wordt "0,5 ui (38 g)").
  if (/\(\s*\d/.test(p.name) && (!p.unit || STUKS.includes(p.unit))) return { q: Math.max(0.5, opHalf(q)), ongeveer: false };
  return { q, ongeveer: false };
}

/**
 * Rekent een ingrediëntregel om naar een ander aantal personen (zie nieuweHoeveelheid).
 * Regels zonder getal blijven zoals ze zijn. Met { lijst: true } voor de boodschappenlijst.
 */
export function scaleIng(txt: string, factor: number, opties: { lijst?: boolean } = {}): string {
  if (!factor || (factor === 1 && !opties.lijst)) return txt;
  const tekst = String(txt).replace(/^\s*(±|\+\/-|ca\.?|circa|ongeveer)\s*/i, "");
  // Een bereik vooraan ("2-3 teentjes"): beide getallen met dezelfde regel omrekenen.
  const bereik = /^\s*(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/.exec(tekst);
  if (bereik?.[1] && bereik[2]) {
    const rest = tekst.slice(bereik[0].length);
    const p = parseIng(`1${rest}`);
    const soort = omrekenSoort(p);
    const a = nieuweHoeveelheid(parseFloat(bereik[1].replace(",", ".")), p, soort, factor, opties.lijst);
    const b = nieuweHoeveelheid(parseFloat(bereik[2].replace(",", ".")), p, soort, factor, opties.lijst);
    const zelfde = Math.abs(a.q - b.q) < 0.01;
    const nieuwRest = a.eenheid ? rest.replace(/^(\s*)\S+/, `$1${a.eenheid}`) : passendGetal(rest, 2, Math.round(b.q * 100) / 100);
    return `${a.ongeveer || b.ongeveer ? "± " : ""}${zelfde ? fmtNum(a.q) : `${fmtNum(a.q)}-${fmtNum(b.q)}`}${nieuwRest}`;
  }
  const m = /^\s*(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?/.exec(tekst);
  if (!m?.[1]) return txt;
  let v = parseFloat(m[1].replace(",", "."));
  if (m[2]) {
    const deler = parseFloat(m[2]);
    if (!deler) return txt;
    v /= deler;
  }
  const p = parseIng(tekst);
  const { q, ongeveer, eenheid } = nieuweHoeveelheid(v, p, omrekenSoort(p), factor, opties.lijst);
  const nieuw = Math.round(q * 100) / 100;
  let achter = tekst.slice(m[0].length);
  if (eenheid) achter = achter.replace(/^(\s*)\S+/, `$1${eenheid}`); // 0,25 kg → 250 g
  // Een gewicht tussen haakjes rekent mee: "2 kipfilets (300 g)" × 2 → "4 kipfilets (600 g)".
  const rest = achter.replace(/\((\d+(?:[.,]\d+)?)\s*(g|gr|gram|kg|ml|cl|dl|l|liter)\)/gi, (_x, g: string, e: string) => {
    const w = netjesGewicht(parseFloat(g.replace(",", ".")) * factor, e.toLowerCase());
    return `(${fmtNum(w.q)} ${w.eenheid ?? e})`;
  });
  return `${ongeveer ? "± " : ""}${fmtNum(q)}${passendGetal(rest, v, nieuw)}`;
}

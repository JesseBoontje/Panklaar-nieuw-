// Ingrediënten lezen, netjes schrijven en omrekenen. Overgenomen uit de oude Panklaar (app.js v42),
// zonder de werking te veranderen. Gebruikt door app en server.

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
];

/** 1,5 → "1,5" · 2,0 → "2". Hooguit één cijfer achter de komma. */
export function fmtNum(n: number): string {
  const r = Math.round(n * 100) / 100;
  if (Math.abs(r - Math.round(r)) < 0.01) return String(Math.round(r));
  return String(Math.round(r * 10) / 10).replace(".", ",");
}

/** "300 g pasta" → {qty: 300, unit: "g", name: "pasta"} · "1/2 citroen" → {qty: 0.5, …} · "olijfolie" → {qty: null, …} */
export function parseIng(text: string): Ingredient {
  const raw = String(text).trim();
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
function woordGetal(woord: string, meervoud: boolean): string {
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
function passendGetal(rest: string, oud: number, nieuw: number): string {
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
  return `${normName(p.name)}|${p.unit}`;
}

/** Schaalt alleen het getal vooraan; regels zonder getal blijven zoals ze zijn. */
export function scaleIng(txt: string, factor: number): string {
  if (!factor || factor === 1) return txt;
  // Een bereik vooraan ("2-3 teentjes"): beide getallen omrekenen. (Nieuw t.o.v. de oude app, die alleen het eerste deed.)
  const bereik = /^\s*(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/.exec(String(txt));
  if (bereik?.[1] && bereik[2]) {
    const a = parseFloat(bereik[1].replace(",", ".")) * factor;
    const b = parseFloat(bereik[2].replace(",", ".")) * factor;
    return `${fmtNum(a)}-${fmtNum(b)}${String(txt).slice(bereik[0].length)}`;
  }
  const m = /^\s*(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?/.exec(String(txt));
  if (!m?.[1]) return txt;
  let v = parseFloat(m[1].replace(",", "."));
  if (m[2]) {
    const deler = parseFloat(m[2]);
    if (!deler) return txt;
    v /= deler;
  }
  const nieuw = Math.round(v * factor * 100) / 100;
  // Een gewicht tussen haakjes rekent mee: "2 kipfilets (300 g)" × 2 → "4 kipfilets (600 g)".
  const rest = String(txt)
    .slice(m[0].length)
    .replace(/\((\d+(?:[.,]\d+)?)\s*(g|gr|gram|kg|ml|cl|dl|l|liter)\)/gi, (_x, g: string, e: string) => `(${fmtNum(parseFloat(g.replace(",", ".")) * factor)} ${e})`);
  return `${fmtNum(v * factor)}${passendGetal(rest, v, nieuw)}`;
}

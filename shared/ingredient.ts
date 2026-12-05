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

/** Het eerste woord in enkelvoud of meervoud zetten, passend bij de nieuwe hoeveelheid ("2 courgettes" × ½ → "1 courgette"). */
function passendGetal(rest: string, oud: number, nieuw: number): string {
  const m = /^(\s*)(\S+)(.*)$/s.exec(rest);
  if (!m) return rest;
  const [, spatie = "", woord = "", staart = ""] = m;
  const laag = woord.toLowerCase();
  let ander = woord;
  if (oud > 1 && nieuw <= 1) {
    if (MEERVOUD[laag]) ander = MEERVOUD[laag];
    else if (/[a-z]es$/.test(laag) && laag.length > 4 && /e$/.test(laag.slice(0, -1))) ander = woord.slice(0, -1); // courgettes → courgette
  } else if (oud <= 1 && nieuw > 1 && Number.isInteger(nieuw)) {
    if (ENKELVOUD[laag]) ander = ENKELVOUD[laag];
    else if (/[a-z]e$/.test(laag) && laag.length > 3 && (!UNITS.includes(laag) || laag.endsWith("je"))) ander = `${woord}s`; // courgette → courgettes, snufje → snufjes
  }
  return `${spatie}${ander}${staart}`;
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

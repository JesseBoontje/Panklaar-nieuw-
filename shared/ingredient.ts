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
  return `${fmtNum(qty)}${unit ? ` ${unit}` : ""} ${name}`.trim();
}

/** Meervoud licht gladstrijken, zodat "courgettes" en "courgette" samenvallen. */
export function normName(n: string): string {
  let x = String(n).toLowerCase().trim().replace(/\s+/g, " ");
  if (x.length > 4 && x.endsWith("s")) x = x.slice(0, -1);
  return x;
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
  return String(txt).replace(/^\s*(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?/, (m, a: string, b?: string) => {
    let v = parseFloat(a.replace(",", "."));
    if (b) {
      const deler = parseFloat(b);
      if (!deler) return m;
      v /= deler;
    }
    return fmtNum(v * factor);
  });
}

// Een recept uit de receptgegevens die een website zelf meestuurt (schema.org Recipe in JSON-LD).
// Albert Heijn Allerhande, Picnic en de meeste kookblogs doen dat. Dan is er geen AI nodig.
import type { Soort } from "./api.ts";

export interface Gevonden {
  naam: string;
  porties: number;
  minuten: number | null;
  ingredienten: string[];
  stappen: string[];
  soort: Soort;
  uitleg: string;
}

function tekst(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return tekst(v[0]);
  if (v && typeof v === "object" && "text" in v) return tekst((v as { text: unknown }).text);
  if (v && typeof v === "object" && "name" in v) return tekst((v as { name: unknown }).name);
  return "";
}

function schoon(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** "PT1H15M" → 75. */
export function isoMinuten(v: unknown): number | null {
  const m = /^P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(tekst(v));
  if (!m || (!m[1] && !m[2])) return null;
  const min = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  return min > 0 && min <= 1440 ? min : null;
}

/** Een stap zonder nummer vooraan; alleen cijfers of leestekens tellen niet als stap. */
function stapTekst(s: string): string {
  const t = schoon(s).replace(/^(?:stap\s*)?\d+\s*[.):-]\s*/i, "");
  return /[a-zà-öø-ÿ]/i.test(t) ? t : "";
}

function stappen(v: unknown): string[] {
  if (typeof v === "string") {
    const ruw = v.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:p|li)>/gi, "\n");
    // Met regeleinden: elke regel een stap. Anders splitsen na een zin, maar niet na een getal ("180 gr. C.").
    const delen = /\n/.test(ruw) ? ruw.split(/\n+/) : ruw.split(/(?<=[a-zà-öø-ÿ)]{2}\.)\s+(?=[A-ZÀ-Ý])/);
    return delen.map(stapTekst).filter(Boolean);
  }
  if (!Array.isArray(v)) return [];
  return v.flatMap((x) => {
    if (typeof x === "string") return [schoon(x)];
    if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o["@type"] === "HowToSection" || Array.isArray(o.itemListElement)) return stappen(o.itemListElement);
      return [stapTekst(tekst(o.text ?? o.name))];
    }
    return [];
  }).filter(Boolean);
}

function soortVan(v: unknown): Soort {
  const t = schoon(Array.isArray(v) ? v.map(tekst).join(" ") : tekst(v)).toLowerCase();
  if (/hoofdgerecht|main|diner|avondeten/.test(t)) return "diner";
  if (/ontbijt|breakfast/.test(t)) return "ontbijt";
  if (/lunch/.test(t)) return "lunch";
  if (/dessert|nagerecht|taart|gebak|zoet|koek/.test(t)) return "zoet";
  if (/bijgerecht|side|salade|soep|voorgerecht/.test(t)) return "bijgerecht";
  return "diner";
}

function zoekRecept(v: unknown): Record<string, unknown> | null {
  if (Array.isArray(v)) {
    for (const x of v) {
      const r = zoekRecept(x);
      if (r) return r;
    }
    return null;
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const type = o["@type"];
  if (type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"))) return o;
  return zoekRecept(o["@graph"]) ?? zoekRecept(o.mainEntity);
}

/** Zoekt het recept in de JSON-LD van een pagina. Null als er geen (bruikbaar) recept in staat. */
export function receptUitPagina(html: string): Gevonden | null {
  const blokken = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const b of blokken) {
    let data: unknown;
    try {
      data = JSON.parse(b[1] ?? "");
    } catch {
      continue;
    }
    const r = zoekRecept(data);
    if (!r) continue;
    const ingredienten = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : [])
      .map((x: unknown) => schoon(tekst(x)))
      .filter(Boolean);
    const st = stappen(r.recipeInstructions);
    const naam = schoon(tekst(r.name));
    if (!naam || !ingredienten.length) continue;
    const porties = parseInt(tekst(r.recipeYield).replace(/[^\d]/g, " ").trim().split(" ")[0] ?? "", 10);
    return {
      naam: naam.slice(0, 80),
      porties: porties >= 1 && porties <= 24 ? porties : 2,
      minuten: isoMinuten(r.totalTime) ?? isoMinuten(r.cookTime),
      ingredienten: ingredienten.slice(0, 60).map((x: string) => x.slice(0, 160)),
      stappen: st.slice(0, 40).map((x) => x.slice(0, 600)),
      soort: soortVan(r.recipeCategory ?? r.recipeCourse),
      uitleg: schoon(tekst(r.description)).slice(0, 400),
    };
  }
  return null;
}

/** Leesbare tekst van een pagina (zonder scripts en opmaak), voor de AI. */
export function paginaTekst(html: string, max = 30_000): string {
  return schoon(html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")).slice(0, max);
}

// Welke ingrediënten bij een kookstap horen, en het label van een timer ("ui en knoflook").
// Overgenomen uit de oude Panklaar (app.js v42), zonder de werking te veranderen.
import { fmtNum, nieuweHoeveelheid, omrekenSoort, parseIng, passendGetal, scaleIng, UNITS } from "./ingredient.ts";

export interface StapIngredient {
  /** De hele regel uit de ingrediëntenlijst. */
  text: string;
  name: string;
  /** Plek (woordnummer) in de staptekst waar hij voor het eerst genoemd wordt. */
  at: number;
}

const ingSim = (a: string, b: string): boolean =>
  a === b || (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b));
const wordsOf = (t: string): string[] =>
  String(t).toLowerCase().replace(/[^a-zà-öø-ÿ]+/g, " ").trim().split(" ").filter(Boolean);

/** Woordjes die in een ingrediëntnaam niets zeggen ("peper en zout"). */
const ING_SKIP = [
  "en", "of", "de", "het", "een", "met", "per", "voor", "naar", "uit", "tot", "in", "op", "aan", "bij", "stuks", "stuk",
  "snufje", "takjes", "takje", "tenen", "teen", "blik", "pak", "bosje", "plakken", "plak",
];
/** Bijvoeglijke woorden vooraan zeggen niets over wát het is. */
const ING_ADJ = [
  "verse", "vers", "gedroogde", "gemalen", "geraspte", "hele", "kleine", "grote", "rode", "witte", "groene",
  "zwarte", "gele", "magere", "volle", "gerookte", "gekookte", "gehakte", "fijngehakte", "zoete", "zure", "jonge", "oude",
];

const ingredientWord = (w: string): string =>
  w === "uien" ? "ui" : w === "eieren" ? "ei" : /^(?:kip|kipfilets?|kipdij(?:en)?|kippenborst(?:en)?)$/.test(w) ? "kip" : w;

/** Elk ingrediënt dat in deze tekst genoemd wordt, op volgorde van noemen. */
export function stepIngs(txt: string, list: readonly string[] = []): StapIngredient[] {
  const words = wordsOf(txt);
  const out: StapIngredient[] = [];
  for (const orig of list) {
    const name = parseIng(String(orig)).name.replace(/\(.*?\)/g, " ");
    const parts = wordsOf(name)
      .filter((w) => w.length >= 2 && !ING_SKIP.includes(w) && !ING_ADJ.includes(w))
      .map(ingredientWord);
    if (!parts.length) continue;
    for (let i = 0; i < words.length; i++) {
      const w = ingredientWord(words[i] ?? "");
      // Korte namen als "ui" alleen precies; langere mogen buigen.
      const hit = parts.some((p) => (p.length < 4 || w.length < 4 ? w === p : ingSim(w, p)));
      if (hit) {
        out.push({ text: String(orig), name, at: i });
        break;
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Korte naam voor op een timerchip. */
export function shortName(n: string): string {
  const w = wordsOf(n.replace(/\(.*?\)/g, " ")).filter((x) => !ING_ADJ.includes(x) && !ING_SKIP.includes(x));
  return (w[0] ?? "timer").slice(0, 16);
}

const TIMER_STOP = new Set([
  "de", "het", "een", "en", "met", "op", "in", "tot", "voor", "van", "aan", "over", "onder", "door", "bij", "naar", "uit",
  "om", "af", "dan", "nog", "ca", "ong", "circa", "ongeveer", "minstens", "tegen",
  "kook", "bak", "roer", "snijd", "snij", "meng", "voeg", "laat", "zet", "breng", "verwarm", "gril", "grill", "stoof",
  "rooster", "klop", "giet", "schep", "prak", "pureer", "marineer", "kruid", "bestrooi", "beleg", "vul", "rol", "week",
  "spoel", "doe", "maak", "warm", "bereid", "pocheer", "sudder", "blancheer", "fruit", "wok", "stoom", "bind", "proef",
  "pers", "was", "dep", "snipper", "hak", "rasp", "schil", "laten", "bakken", "koken", "gaar", "beetgaar",
]);

/** Een woord uit de staptekst als klein label; werkwoorden en stopwoorden overslaan. */
export function labelFromStep(txt: string, at?: number): string {
  const clean = (w: string) => w.toLowerCase().replace(/[.,;:!?()]/g, "");
  const ok = (w: string) =>
    !!w && !/^\d+$/.test(w) && !/^(min|minuten|minuut|sec|seconden|uur)$/.test(w) && !TIMER_STOP.has(w) && w.length >= 3;
  const tekst = String(txt);
  const plek = at ?? tekst.length;
  const before = tekst.slice(0, plek).split(/\s+/).map(clean).filter(Boolean);
  for (let i = before.length - 1; i >= 0; i--) {
    const w = before[i] ?? "";
    if (ok(w)) return w;
  }
  const after = tekst.slice(plek).split(/\s+/).map(clean).filter(Boolean);
  for (const w of after) if (ok(w)) return w;
  return "timer";
}

/** Waar je in bakt of kookt (olie, boter, water, bouillon, peper en zout): dat is niet wát er gaar wordt. */
function isMedium(naam: string): boolean {
  const woorden = wordsOf(naam.replace(/\(.*?\)/g, " ")).filter((w) => !ING_SKIP.includes(w) && !ING_ADJ.includes(w));
  if (!woorden.length) return false;
  return woorden.every(
    (w) => /(?:olie|boter|bouillon|fond)$/.test(w) || ["water", "zout", "peper", "margarine", "ghee", "bakvet", "frituurvet"].includes(w),
  );
}

function namen(hits: StapIngredient[]): string {
  return [...new Set(hits.map((h) => shortName(h.name)))].join(" en ");
}

/**
 * Benoemt wat bij de getimede handeling de pan in gaat (aangepast op verzoek van Jesse, 5 dec: nooit de olie,
 * boter of bouillon, en "bak hem" kijkt terug naar wat eerder genoemd is). Kijkt bij "laat bakken" terug naar de laatste
 * toevoeging, ook in de vorige kookstap. `at` is de plek van de tijd in de staptekst.
 */
export function timerLabel(txt: string, list: readonly string[], at?: number, previousSteps: readonly string[] = []): string {
  const source = String(txt);
  const plek = at ?? source.length;
  const actionPattern = /\b(?:bak|kook|rooster|fruit|stoom|gril|grill|stoof|verwarm|sudder|blancheer|wok|frituur|smelt|voeg|doe|schep|giet|leg|laat)\b/gi;
  function subject(text: string, limit: number): string {
    const actions = [...text.matchAll(actionPattern)];
    for (let i = actions.length - 1; i >= 0; i--) {
      const action = actions[i];
      if (!action || action.index > limit) continue;
      const tail = text.slice(action.index + action[0].length, actions[i + 1]?.index ?? text.length);
      // Een latere zin of bereiding hoort niet meer bij deze handeling.
      const object = tail.split(/[.;!?](?:\s|$)|\b(?:terwijl|ondertussen|daarna|vervolgens)\b/i)[0] ?? "";
      // "Bak ui in boter" en "voeg rijst toe aan de ui": het object staat voor het medium.
      const direct = object.split(/\b(?:in|aan|bij|toe|met)\b/i)[0] ?? "";
      const directHits = stepIngs(direct, list).filter((h) => !isMedium(h.name));
      const hits = directHits.length ? directHits : stepIngs(object, list).filter((h) => !isMedium(h.name));
      if (hits.length) return namen(hits);
      // "bak hem", "fruit ze": wat er eerder in de stap genoemd werd (niet de olie of de bouillon).
      if (/\b(?:hem|ze|het|die|dat|alles)\b/i.test(direct) || stepIngs(object, list).length) {
        const eerder = stepIngs(text.slice(0, action.index), list).filter((h) => !isMedium(h.name));
        if (eerder.length) return namen(eerder);
      }
      if (/\boven\b/i.test(object) && /verwarm/i.test(action[0])) return "oven";
    }
    return "";
  }
  const found = subject(source, plek);
  if (found) return found;
  if (/\brust(?:en)?\b/i.test(source)) return "rusten";
  // Alleen terugkijken als de huidige stap zelf geen onderwerp benoemt.
  const hits = stepIngs(source.slice(0, plek), list).filter((h) => !isMedium(h.name));
  if (hits.length) return namen(hits);
  for (let i = previousSteps.length - 1; i >= 0; i--) {
    const vorige = String(previousSteps[i]);
    const gevonden = subject(vorige, vorige.length);
    if (gevonden) return gevonden;
  }
  if (/\boven\b/i.test(source)) return "oven";
  return labelFromStep(source, plek);
}

export interface StapTimer {
  /** Mag een kommagetal zijn ("1,5 min"). */
  minuten: number;
  label: string;
}

/**
 * De timer die bij een stap hoort: het getal direct vóór "min" of "uur" ("bak 6 tot 8 min" → 8 min, zoals de oude app;
 * "1,5 min" → 1,5 min; "1 uur" → 60 min), met het label uit timerLabel. Null als de stap geen tijd noemt.
 */
export function stapTimer(stap: string, ingredienten: readonly string[], vorigeStappen: readonly string[] = []): StapTimer | null {
  const m = /(\d+(?:[.,]\d+)?)\s*(min|minuten|minuut|uur)\b/i.exec(String(stap));
  if (!m?.[1] || !m[2]) return null;
  const getal = parseFloat(m[1].replace(",", "."));
  const minuten = m[2].toLowerCase() === "uur" ? getal * 60 : getal;
  if (!(minuten > 0) || minuten > 600) return null;
  return { minuten, label: timerLabel(stap, ingredienten, m.index, vorigeStappen) };
}

const HOEVEELHEID_EENHEDEN = UNITS.filter((u) => !["stuk", "stuks"].includes(u));
const GETAL = "(\\d+(?:[.,]\\d+)?(?:\\s*\\/\\s*\\d+)?)";

function getalVan(tekst: string): number {
  const [a, b] = tekst.split("/").map((x) => parseFloat(x.trim().replace(",", ".")));
  return b ? (a ?? 0) / b : (a ?? 0);
}

/**
 * Een hoeveelheid uit een stap omrekenen met de regel van het ingrediënt (vast, kruid, heel, gewoon).
 * achter = wat er direct na het getal staat (" ui", " kg aardappelen"); dat krijgt het juiste getal of de nieuwe eenheid.
 */
function schaalSlim(getal: string, achter: string, unit: string, naam: string, factor: number): string {
  const qty = getalVan(getal);
  const p = { qty, unit: unit.toLowerCase(), name: naam };
  const { q, ongeveer, eenheid } = nieuweHoeveelheid(qty, p, omrekenSoort(p), factor);
  const tekst = eenheid ? achter.replace(/^(\s*)\S+/, `$1${eenheid}`) : passendGetal(achter, qty, Math.round(q * 100) / 100);
  return `${ongeveer ? "± " : ""}${fmtNum(q)}${tekst}`;
}

/** Waar het eerste ingrediënt in deze tekst staat (ook "kipfilet" bij "kipfilets"), of null. */
function eersteIngredient<T extends { woord: string }>(tekst: string, ings: readonly T[]): T | undefined {
  let beste: { ing: T; plek: number } | undefined;
  for (const ing of ings) {
    const stam = ing.woord.length > 4 ? ing.woord.replace(/(en|s)$/, "") : ing.woord;
    const m = new RegExp(`(^|[^a-zà-öø-ÿ])${stam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).exec(tekst);
    if (m && (!beste || m.index < beste.plek)) beste = { ing, plek: m.index };
  }
  return beste?.ing;
}

/** Hoeveelheden in de staptekst zelf omrekenen ("200 g", "1 el", "1 ui"), niet de minuten of graden. */
export function schaalStap(stap: string, ingredienten: readonly string[], factor: number): string {
  if (!factor || factor === 1) return stap;
  const ings = ingredienten
    .map((r) => {
      const naam = parseIng(r).name;
      return { naam, woord: naam.replace(/\(.*?\)/g, " ").trim().split(/\s+/)[0]?.toLowerCase() ?? "" };
    })
    .filter((x) => x.woord.length >= 2);
  const namen = ings.map((x) => x.woord);
  const woorden = [...HOEVEELHEID_EENHEDEN, ...namen].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!woorden.length) return stap;
  const patroon = new RegExp(`${GETAL}(\\s*)(${woorden.join("|")})(?=[^a-zà-öø-ÿ]|$)`, "gi");
  return stap.replace(patroon, (m: string, getal: string, spatie: string, woord: string, plek: number) => {
    const laag = woord.toLowerCase();
    let ing = ings.find((x) => x.woord === laag);
    let unit = "";
    if (!ing) {
      // Een eenheid ("1 el", "2 tenen"): het ingrediënt staat er vlak achter (het eerste dat genoemd wordt).
      unit = laag;
      ing = eersteIngredient(stap.slice(plek + m.length, plek + m.length + 40).toLowerCase(), ings);
    }
    return schaalSlim(getal, `${spatie}${woord}`, unit, ing?.naam ?? "", factor);
  });
}

/** Tip bij een ovenstap als er veel meer of minder gemaakt wordt: de tijd rekent niet mee. */
export function ovenTip(stap: string, factor: number): string | null {
  if (!/\boven\b/i.test(stap) || !/\d+\s*(min|minuten|minuut|uur)\b/i.test(stap)) return null;
  if (factor >= 1.5) return "Grotere schaal: reken op 10 tot 15 min langer en prik in het midden om te testen.";
  if (factor <= 0.6) return "Kleinere schaal: kijk 5 tot 10 min eerder of het gaar is.";
  return null;
}

/**
 * Wat er bij deze stap aan hoeveelheden hoort. Noemt de stap zelf een hoeveelheid ("in 1 el olijfolie"), dan die
 * (omgerekend); anders de regel uit de ingrediëntenlijst (omgerekend).
 */
export function stapHoeveelheden(stap: string, ingredienten: readonly string[], factor: number): string[] {
  return stepIngs(stap, ingredienten).map((h) => {
    const p = parseIng(h.text);
    const naam = p.name.replace(/\(.*?\)/g, " ").trim().split(/\s+/)[0] ?? "";
    const eenheid = p.unit ? `(?:${p.unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.?\\s+)?` : "";
    const hier = naam ? new RegExp(`${GETAL}\\s*${eenheid}(?:\\w+\\s+){0,2}${naam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").exec(stap) : null;
    if (hier?.[1] && p.qty != null) {
      const achter = `${p.unit ? ` ${p.unit}` : ""} ${p.name}`;
      return (!factor || factor === 1 ? `${fmtNum(getalVan(hier[1]))}${achter}` : schaalSlim(hier[1], achter, p.unit, p.name, factor)).trim();
    }
    return scaleIng(String(h.text), factor);
  });
}

/**
 * Vragen over hoeveelheid of tijd beantwoorden uit het recept zelf, zonder AI (zoals de oude app, recipeAnswer).
 * Null als het recept het antwoord niet geeft; dan kan de AI helpen.
 */
export function receptAntwoord(vraag: string, ingredienten: readonly string[], stappen: readonly string[]): string | null {
  const laag = vraag.toLowerCase();
  if (/waarom|hoezo|waarvoor|kan ik|mag ik|wat als|in plaats van|vervang/.test(laag)) return null;
  if (/hoeveel|hoe veel|hoeveelheid|gram|aantal|\bml\b|\bgr\b|liter|deciliter|lepel/.test(laag)) {
    const hits = stepIngs(laag, ingredienten);
    if (hits.length) return hits.map((h) => h.text).join("\n");
  }
  if (/hoe lang|hoelang|hoeveel minuten|tijd/.test(laag)) {
    const hits = stepIngs(laag, ingredienten);
    const metTijd = stappen.filter((st) => /\d+\s*(min|minuten|minuut|uur|sec)/i.test(st));
    const mijn = hits.length ? metTijd.filter((st) => stepIngs(st, hits.map((h) => h.text)).length) : [];
    const keuze = mijn.length ? mijn : hits.length ? [] : metTijd;
    if (keuze.length) return keuze.join("\n");
  }
  return null;
}

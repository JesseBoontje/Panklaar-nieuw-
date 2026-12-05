// Welk bewegend plaatje bij een kookstap hoort, gekozen op het werkwoord (zie docs/werktekening/02).
// Bij twee werkwoorden telt het laatste vóór de tijd ("fruit ze 3 min" → bakken). Zonder tijd het eerste.

export const BEWEGINGEN = ["bakken", "roeren", "koken", "snijden", "oven", "kloppen", "rusten", "opdienen", "pan"] as const;
export type Beweging = (typeof BEWEGINGEN)[number];

const PATRONEN: [Beweging, RegExp][] = [
  ["oven", /\b(?:oven|gratineer\w*)\b/gi],
  ["rusten", /\b(?:dek\s+\w*\s*af|laat\s+(?:\w+\s+){0,3}(?:rusten|afkoelen|trekken)|rusten|afkoelen)\b/gi],
  ["opdienen", /\b(?:serveer\w*|schep\s+(?:\w+\s+){0,2}op|maak\s+(?:\w+\s+){0,2}af|garneer\w*|opdienen)\b/gi],
  ["roeren", /\b(?:roer\w*|schep\w*|meng\s+(?:\w+\s+){0,4}door)\b/gi],
  ["kloppen", /\b(?:klop\w*|mix\w*|pureer\w*|meng\w*)\b/gi],
  ["snijden", /\b(?:snijd\w*|snij|snipper\w*|hak\w*|rasp\b|schil\w*)\b/gi],
  ["bakken", /\b(?:bak|bakken|braad\w*|fruit|schroei\w*|rooster\w*)\b/gi],
  ["koken", /\b(?:kook|koken|breng\s+(?:\w+\s+){0,4}aan\s+de\s+kook|sudder\w*|blancheer\w*|verwarm\w*)\b/gi],
];

const TIJD = /\d+(?:[.,]\d+)?\s*(?:(?:tot|à|-|–)\s*\d+\s*)?(?:min\b|minuten|minuut|uur|sec\b|seconden)/i;

export function kiesBeweging(stap: string): Beweging {
  const tekst = String(stap);
  const treffers: { plek: number; b: Beweging }[] = [];
  for (const [b, patroon] of PATRONEN) {
    for (const m of tekst.matchAll(patroon)) {
      // Op dezelfde plek wint het eerste patroon in de lijst ("schep op" is opdienen, niet roeren).
      if (!treffers.some((t) => t.plek === m.index)) treffers.push({ plek: m.index, b });
    }
  }
  if (!treffers.length) return "pan";
  treffers.sort((a, z) => a.plek - z.plek);
  const tijd = TIJD.exec(tekst);
  const voor = tijd ? treffers.filter((t) => t.plek < tijd.index) : [];
  const gekozen = voor.length ? voor[voor.length - 1]!.b : treffers[0]!.b;
  // Verwarmen of bakken met de oven erbij: dan is het de oven.
  if ((gekozen === "koken" || gekozen === "bakken") && treffers.some((t) => t.b === "oven")) return "oven";
  return gekozen;
}

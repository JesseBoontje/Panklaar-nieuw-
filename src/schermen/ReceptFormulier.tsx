import { useState } from "preact/hooks";
import { NIVEAUS, type Niveau, type Recept, type ReceptInvoer, SOORTEN, type Soort } from "../../shared/api.ts";
import { ApiFout } from "../api.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";

function regels(tekst: string): string[] {
  return tekst
    .split("\n")
    .map((r) => r.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

/** Een recept maken of bewerken. Ingrediënten en stappen: één per regel. */
export function ReceptFormulier({
  oud,
  begin,
  opBewaar,
  opTerug,
  opUitgelogd,
}: {
  oud?: Recept;
  /** Vooraf ingevuld, bijvoorbeeld een ingeladen recept. */
  begin?: ReceptInvoer;
  opBewaar: (r: ReceptInvoer) => Promise<void>;
  opTerug: () => void;
  opUitgelogd: () => void;
}) {
  const bron = oud ?? begin;
  const [naam, zetNaam] = useState(bron?.naam ?? "");
  const [soort, zetSoort] = useState<Soort>(bron?.soort ?? "diner");
  const [niveau, zetNiveau] = useState<Niveau>(bron?.niveau ?? "makkelijk");
  const [minuten, zetMinuten] = useState(bron?.minuten ? String(bron.minuten) : "");
  const [porties, zetPorties] = useState(bron?.porties ?? 2);
  const [uitleg, zetUitleg] = useState(bron?.uitleg ?? "");
  const [ingredienten, zetIngredienten] = useState((bron?.ingredienten ?? []).join("\n"));
  const [stappen, zetStappen] = useState((bron?.stappen ?? []).join("\n"));
  const [prive, zetPrive] = useState(bron?.zichtbaar === "private");
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const magZichtbaarKiezen = !oud || oud.benMaker;

  async function verstuur(e: Event) {
    e.preventDefault();
    if (bezig) return;
    if (!naam.trim()) return zetFout("Geef het recept een naam.");
    const min = minuten.trim() ? Number(minuten) : null;
    if (min !== null && (!Number.isInteger(min) || min < 1 || min > 1440)) return zetFout("Minuten: een heel getal van 1 tot 1440.");
    zetFout(null);
    zetBezig(true);
    try {
      await opBewaar({
        naam,
        soort,
        niveau,
        minuten: min,
        porties,
        uitleg,
        ingredienten: regels(ingredienten),
        stappen: regels(stappen),
        zichtbaar: prive ? "private" : "house",
      });
    } catch (err) {
      if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
      zetFout(err instanceof ApiFout ? err.message : "Bewaren lukte niet. Probeer het nog eens.");
      zetBezig(false);
    }
  }

  return (
    <main class="scherm">
      <div class="detail-kop">
        <button class="knop leeg klein" type="button" onClick={opTerug}>
          <Icoon naam="terug" />
          Annuleren
        </button>
      </div>
      <h1 class="groot-titel">{oud ? "Recept bewerken" : begin ? "Ingeladen recept nakijken" : "Nieuw recept"}</h1>
      <form class="formulier" onSubmit={verstuur} noValidate>
        <label class="veld">
          <span>Naam</span>
          <span class="invoer">
            <input name="naam" value={naam} maxLength={80} onInput={(e) => zetNaam(e.currentTarget.value)} required />
          </span>
        </label>

        <fieldset class="veld">
          <legend>Soort</legend>
          <div class="chips">
            {SOORTEN.map((s) => (
              <button key={s} type="button" class={soort === s ? "chip aan" : "chip"} aria-pressed={soort === s} onClick={() => zetSoort(s)}>
                {s}
              </button>
            ))}
          </div>
        </fieldset>

        <div class="naast">
          <label class="veld">
            <span>Minuten</span>
            <span class="invoer">
              <input name="minuten" inputMode="numeric" value={minuten} onInput={(e) => zetMinuten(e.currentTarget.value.replace(/\D/g, ""))} />
            </span>
          </label>
          <div class="veld">
            <span>Porties</span>
            <div class="porties">
              <button class="knop rond" type="button" aria-label="Minder porties" disabled={porties <= 1} onClick={() => zetPorties(porties - 1)}>
                <Icoon naam="min" />
              </button>
              <b>{porties}</b>
              <button class="knop rond" type="button" aria-label="Meer porties" disabled={porties >= 24} onClick={() => zetPorties(porties + 1)}>
                <Icoon naam="plus" />
              </button>
            </div>
          </div>
        </div>

        <fieldset class="veld">
          <legend>Niveau</legend>
          <div class="chips">
            {NIVEAUS.map((n) => (
              <button key={n} type="button" class={niveau === n ? "chip aan" : "chip"} aria-pressed={niveau === n} onClick={() => zetNiveau(n)}>
                {n}
              </button>
            ))}
          </div>
        </fieldset>

        <label class="veld">
          <span>Ingrediënten, één per regel (bijv. 200 g risottorijst)</span>
          <span class="invoer">
            <textarea name="ingredienten" rows={7} value={ingredienten} onInput={(e) => zetIngredienten(e.currentTarget.value)} />
          </span>
        </label>
        <label class="veld">
          <span>Stappen, één per regel</span>
          <span class="invoer">
            <textarea name="stappen" rows={7} value={stappen} onInput={(e) => zetStappen(e.currentTarget.value)} />
          </span>
        </label>
        <label class="veld">
          <span>Korte uitleg (mag leeg)</span>
          <span class="invoer">
            <textarea name="uitleg" rows={2} maxLength={600} value={uitleg} onInput={(e) => zetUitleg(e.currentTarget.value)} />
          </span>
        </label>

        {magZichtbaarKiezen && (
          <label class="vinkje">
            <input type="checkbox" checked={prive} onChange={(e) => zetPrive(e.currentTarget.checked)} />
            <span>Privé: alleen ik zie dit recept</span>
          </label>
        )}

        <Foutje tekst={fout} />
        <button class="knop groot" type="submit" disabled={bezig}>
          <Icoon naam="check" />
          {bezig ? "Even geduld…" : "Bewaren"}
        </button>
      </form>
    </main>
  );
}

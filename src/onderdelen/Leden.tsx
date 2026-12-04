import { useState } from "preact/hooks";
import type { Huisgenoot } from "../../shared/api.ts";
import { ApiFout, wis } from "../api.ts";
import { Foutje } from "./Foutje.tsx";
import { Icoon } from "./Icoon.tsx";

/**
 * B9: wie er in het huis wonen. De eigenaar kan iemand verwijderen; dat kan niet terug, dus eerst een vraag.
 * Na het verwijderen krijgt `opGewijzigd` de nieuwe lijst.
 */
export function Leden({
  leden,
  ikBenEigenaar,
  opGewijzigd,
  opUitgelogd,
}: {
  leden: Huisgenoot[];
  ikBenEigenaar: boolean;
  opGewijzigd: (leden: Huisgenoot[]) => void;
  opUitgelogd: () => void;
}) {
  const [vraag, zetVraag] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const [klaar, zetKlaar] = useState<string | null>(null);

  async function verwijder(l: Huisgenoot) {
    if (bezig) return;
    zetBezig(true);
    zetFout(null);
    try {
      const { leden: nieuw } = await wis<{ leden: Huisgenoot[] }>(`/api/huis/leden/${l.id}`);
      zetVraag(null);
      zetKlaar(`${l.naam} woont niet meer in het huis en kan nergens meer bij.`);
      opGewijzigd(nieuw);
    } catch (err) {
      if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
      zetFout(err instanceof ApiFout ? err.message : "Verwijderen lukte niet. Probeer het nog eens.");
    } finally {
      zetBezig(false);
    }
  }

  return (
    <>
      <ul class="leden">
        {leden.map((l) => (
          <li key={l.id}>
            <span class="wie klein" aria-hidden="true">
              {l.naam.slice(0, 1).toLocaleUpperCase("nl-NL")}
            </span>
            <span class="lid-naam">
              <b>{l.naam}</b>
              {l.ikZelf ? " (jij)" : ""}
              <br />
              <span class="zacht">{l.rol === "eigenaar" ? "eigenaar" : "huisgenoot"}</span>
            </span>
            {ikBenEigenaar && !l.ikZelf && vraag !== l.id && (
              <button class="knop klein leeg" type="button" onClick={() => zetVraag(l.id)} aria-label={`${l.naam} verwijderen`}>
                <Icoon naam="prul" />
                Verwijderen
              </button>
            )}
            {vraag === l.id && (
              <div class="sketch card verwijder-vraag" role="alertdialog" aria-label={`${l.naam} uit het huis halen?`}>
                <p>
                  <b>{l.naam} uit het huis halen?</b> Dit kan niet terug. {l.naam} kan dan nergens meer bij. Wat {l.naam} privé
                  had, blijft privé; wat met het huis gedeeld was, blijft staan.
                </p>
                <div class="rij">
                  <button class="knop" type="button" onClick={() => verwijder(l)} disabled={bezig}>
                    {bezig ? "Even geduld…" : `Ja, verwijder ${l.naam}`}
                  </button>
                  <button class="knop leeg" type="button" onClick={() => zetVraag(null)} disabled={bezig}>
                    Nee
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Foutje tekst={fout} />
      {klaar && (
        <p class="zacht" role="status">
          {klaar}
        </p>
      )}
    </>
  );
}

import { useState } from "preact/hooks";
import type { Ik } from "../../shared/api.ts";
import { sleutelKnop, sleutelWoord } from "../apparaat.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";
import { foutTekst, kanFaceId, nieuweSleutel } from "../sleutel.ts";

/** Binnen via een koppellink of een mailcode. Bied Face ID aan voor de volgende keer. */
export function Gekoppeld({ ik, verder }: { ik: Ik; verder: () => void }) {
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const woord = sleutelWoord();

  async function instellen() {
    if (bezig) return;
    zetFout(null);
    zetBezig(true);
    try {
      await nieuweSleutel();
      verder();
    } catch (err) {
      zetFout(foutTekst(err, "instellen"));
      zetBezig(false);
    }
  }

  return (
    <main class="scherm midden">
      <Pannetje naam />
      <h2 class="titel">Gelukt, {ik.naam}!</h2>
      <p class="lead">Je bent binnen op dit apparaat. Wil je hier voortaan inloggen met {woord}?</p>
      <div class="acties">
        {kanFaceId() && (
          <button class="knop groot" type="button" onClick={instellen} disabled={bezig}>
            <Icoon naam="face" />
            {bezig ? "Even geduld…" : `${sleutelKnop()} instellen`}
          </button>
        )}
        <Foutje tekst={fout} />
        <button class="knop leeg" type="button" onClick={verder} disabled={bezig}>
          Later
        </button>
      </div>
    </main>
  );
}

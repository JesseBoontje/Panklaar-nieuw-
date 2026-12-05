import { useEffect, useState } from "preact/hooks";
import type { KoppelVerzoek } from "../../shared/api.ts";
import { ApiFout, stuur } from "../api.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";

const VERZOEK_SLEUTEL = "panklaar-koppelverzoek";

/** Het koppelverzoek van Claude dat op dit apparaat openstaat (bewaard zolang het tabblad open is, ook over inloggen heen). */
export function openVerzoek(): string | null {
  try {
    return sessionStorage.getItem(VERZOEK_SLEUTEL);
  } catch {
    return null;
  }
}

export function bewaarVerzoek(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(VERZOEK_SLEUTEL, id);
    else sessionStorage.removeItem(VERZOEK_SLEUTEL);
  } catch {
    // privévenster: dan werkt het alleen zonder tussendoor inloggen
  }
}

interface Props {
  verzoek: string;
  klaar: () => void;
  opUitgelogd: () => void;
}

/** "Claude wil bij jouw Panklaar." Toestaan of weigeren; daarna gaat het terug naar Claude. */
export function Toestaan({ verzoek, klaar, opUitgelogd }: Props) {
  const [info, zetInfo] = useState<KoppelVerzoek | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);

  useEffect(() => {
    stuur<KoppelVerzoek>("/api/koppeling/verzoek", { verzoek })
      .then(zetInfo)
      .catch((err: unknown) => {
        if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
        bewaarVerzoek(null);
        zetFout(err instanceof ApiFout ? err.message : "Dit koppelverzoek kon niet geladen worden.");
      });
  }, [verzoek]);

  async function beslis(toestaan: boolean) {
    if (bezig) return;
    zetBezig(true);
    zetFout(null);
    try {
      const { terug } = await stuur<{ terug: string }>("/api/koppeling/besluit", { verzoek, toestaan });
      bewaarVerzoek(null);
      location.href = terug;
    } catch (err) {
      bewaarVerzoek(null);
      zetFout(err instanceof ApiFout ? err.message : "Dat lukte niet. Begin in Claude opnieuw met koppelen.");
      zetBezig(false);
    }
  }

  return (
    <main class="scherm midden toestaan">
      <Pannetje naam />
      {info ? (
        <>
          <h2 class="titel">{info.app} wil bij jouw Panklaar</h2>
          <section class="sketch card rechten" aria-label="Wat de app mag">
            <p class="met-icoon">
              <Icoon naam="boek" />
              <span>Je recepten, weekplanning en boodschappen lezen</span>
            </p>
            {info.schrijven && (
              <p class="met-icoon">
                <Icoon naam="plus" />
                <span>Recepten toevoegen, een dag plannen en boodschappen erbij zetten</span>
              </p>
            )}
            <p class="met-icoon zacht">
              <Icoon naam="lock" />
              <span>Nooit wissen of delen, en nooit je gezinsleden of allergieën. Alleen wat jij zelf ook ziet.</span>
            </p>
          </section>
          {info.vertrouwd ? (
            <p class="zacht">Daarna ga je terug naar {info.terugNaar}. Ontkoppelen kan altijd in Jij.</p>
          ) : (
            <p class="fout" role="alert">
              <Icoon naam="alert" />
              <span>Let op: dit gaat daarna naar {info.terugNaar || "een onbekend adres"}, niet naar Claude. Weiger als je dit niet zelf begon.</span>
            </p>
          )}
          <div class="acties">
            <button class="knop groot" type="button" disabled={bezig} onClick={() => void beslis(true)}>
              <Icoon naam="check" />
              {bezig ? "Even geduld…" : "Toestaan"}
            </button>
            <button class="knop leeg" type="button" disabled={bezig} onClick={() => void beslis(false)}>
              Weigeren
            </button>
          </div>
        </>
      ) : (
        !fout && <p class="zacht">Even ophalen…</p>
      )}
      <Foutje tekst={fout} />
      {fout && (
        <div class="acties">
          <button class="knop leeg" type="button" onClick={klaar}>
            Naar Panklaar
          </button>
        </div>
      )}
    </main>
  );
}

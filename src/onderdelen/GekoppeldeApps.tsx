import { useEffect, useState } from "preact/hooks";
import type { Koppeling } from "../../shared/api.ts";
import { ApiFout, haal, stuur } from "../api.ts";
import { Foutje } from "./Foutje.tsx";
import { Icoon } from "./Icoon.tsx";

const datum = (ms: number) => new Date(ms).toLocaleDateString("nl-NL", { day: "numeric", month: "long" });

/** Jij › Claude: de gekoppelde apps, ontkoppelen, en het adres om in Claude te zetten. */
export function GekoppeldeApps({ opUitgelogd }: { opUitgelogd: () => void }) {
  const [lijst, zetLijst] = useState<Koppeling[] | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState<string | null>(null);
  const [gekopieerd, zetGekopieerd] = useState(false);
  const adres = `${location.origin}/mcp`;

  function opFout(err: unknown, standaard: string) {
    if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
    zetFout(err instanceof ApiFout ? err.message : standaard);
  }

  async function laad() {
    try {
      zetLijst((await haal<{ koppelingen: Koppeling[] }>("/api/koppelingen")).koppelingen);
    } catch (err) {
      opFout(err, "Kon de gekoppelde apps niet laden.");
    }
  }

  useEffect(() => {
    void laad();
  }, []);

  async function ontkoppel(id: string) {
    if (bezig) return;
    zetBezig(id);
    zetFout(null);
    try {
      await stuur("/api/koppelingen/ontkoppel", { id });
      await laad();
    } catch (err) {
      opFout(err, "Ontkoppelen lukte niet. Probeer het nog eens.");
    }
    zetBezig(null);
  }

  async function kopieer() {
    try {
      await navigator.clipboard.writeText(adres);
      zetGekopieerd(true);
    } catch {
      zetFout("Kopiëren lukte niet. Houd het adres ingedrukt om het te kopiëren.");
    }
  }

  return (
    <section class="sketch card gekoppeld" aria-label="Gekoppelde apps">
      {lijst && lijst.length > 0 ? (
        <ul class="koppelingen">
          {lijst.map((k) => (
            <li key={k.id}>
              <div>
                <b>{k.app}</b>
                <span class="zacht">
                  {k.schrijven ? "lezen en toevoegen" : "alleen lezen"} · sinds {datum(k.sinds)}
                </span>
              </div>
              <button class="knop klein leeg" type="button" disabled={bezig !== null} onClick={() => void ontkoppel(k.id)}>
                {bezig === k.id ? "Even geduld…" : "Ontkoppelen"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="zacht">Nog niets gekoppeld. Voeg in Claude een connector toe met dit adres en log in met Face ID:</p>
      )}
      <div class="adres-rij">
        <code class="adres">{adres}</code>
        <button class="knop klein leeg" type="button" onClick={() => void kopieer()}>
          <Icoon naam={gekopieerd ? "check" : "copy"} />
          {gekopieerd ? "Gekopieerd" : "Kopiëren"}
        </button>
      </div>
      <p class="zacht">Claude kan recepten zoeken en toevoegen, plannen en boodschappen erbij zetten. Nooit wissen, delen of je gezin zien.</p>
      <Foutje tekst={fout} />
    </section>
  );
}

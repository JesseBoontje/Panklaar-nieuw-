import { useEffect, useState } from "preact/hooks";
import type { Ik, ReceptKaart } from "../../shared/api.ts";
import { haalMetKopie } from "../api.ts";
import { moetNaarBeginscherm } from "../apparaat.ts";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";
import type { ReceptBegin } from "./Recepten.tsx";

export function groet(uur: number): string {
  if (uur < 6) return "Goedenacht";
  if (uur < 12) return "Goedemorgen";
  if (uur < 18) return "Goedemiddag";
  return "Goedenavond";
}

/** Het startscherm: groet, en de laatst bijgewerkte recepten. */
export function Thuis({ ik, naarRecepten }: { ik: Ik; naarRecepten: (b: ReceptBegin) => void }) {
  const [recent, zetRecent] = useState<ReceptKaart[] | null>(null);
  useEffect(() => {
    haalMetKopie<{ recepten: ReceptKaart[] }>("/api/recepten")
      .then((d) => zetRecent([...d.recepten].sort((a, b) => b.bijgewerkt - a.bijgewerkt).slice(0, 3)))
      .catch(() => zetRecent([]));
  }, []);

  return (
    <main class="scherm">
      <header class="kop">
        <Pannetje klein />
        <div>
          <h1 class="groot-titel">
            {groet(new Date().getHours())}, {ik.naam}
          </h1>
          <p class="zacht">{ik.huis}</p>
        </div>
      </header>
      {recent !== null && recent.length === 0 && (
        <section class="sketch card leeg-vak">
          <p class="lead">Jullie kookboek is nog leeg.</p>
          <button class="knop groot" type="button" onClick={() => naarRecepten({ soort: "nieuw" })}>
            <Icoon naam="plus" />
            Eerste recept maken
          </button>
        </section>
      )}
      {recent !== null && recent.length > 0 && (
        <>
          <h2 class="kopje">Laatst bijgewerkt</h2>
          <ul class="kaartlijst">
            {recent.map((k) => (
              <li key={k.id}>
                <button
                  type="button"
                  class={`sketch card receptkaart soort-${k.soort.replace(/ /g, "-")}`}
                  onClick={() => naarRecepten({ soort: "bekijk", id: k.id })}
                >
                  <span class="naam">{k.naam}</span>
                  <span class="zacht">
                    {k.soort}
                    {k.minuten ? ` · ${k.minuten} min` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button class="knop breed leeg" type="button" onClick={() => naarRecepten({ soort: "lijst" })}>
            <Icoon naam="boek" />
            Alle recepten
          </button>
        </>
      )}
      {moetNaarBeginscherm() && (
        <p class="sketch soft card met-icoon tip">
          <Icoon naam="deel" />
          <span>
            Tik op <b>Deel</b> en dan <b>Zet op beginscherm</b>. Dan opent Panklaar als app.
          </span>
        </p>
      )}
    </main>
  );
}

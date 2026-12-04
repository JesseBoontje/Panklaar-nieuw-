import type { Ik } from "../../shared/api.ts";
import { moetNaarBeginscherm } from "../apparaat.ts";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";

export function groet(uur: number): string {
  if (uur < 6) return "Goedenacht";
  if (uur < 12) return "Goedemorgen";
  if (uur < 18) return "Goedemiddag";
  return "Goedenavond";
}

/** Het startscherm. In stap B1 is er alleen het huis; recepten komen in stap B2. */
export function Thuis({ ik }: { ik: Ik }) {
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
      <section class="sketch card leeg-vak">
        <p class="lead">Jullie kookboek is nog leeg.</p>
        <p class="zacht">Recepten maken en de recepten uit de oude Panklaar overzetten komt in de volgende stap.</p>
      </section>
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

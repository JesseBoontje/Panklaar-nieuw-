import type { ComponentChildren } from "preact";
import { Pannetje } from "../onderdelen/Pannetje.tsx";

/** Een rustig scherm met één boodschap, zoals "nog niet ingericht" of "geen verbinding". */
export function Bericht({ titel, children }: { titel: string; children: ComponentChildren }) {
  return (
    <main class="scherm midden">
      <Pannetje naam />
      <h2 class="titel">{titel}</h2>
      {children}
    </main>
  );
}

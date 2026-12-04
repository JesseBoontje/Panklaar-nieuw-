import { Icoon } from "./Icoon.tsx";

/** Een foutmelding die schermlezers meteen voorlezen. */
export function Foutje({ tekst }: { tekst: string | null }) {
  if (!tekst) return null;
  return (
    <p class="fout" role="alert">
      <Icoon naam="alert" />
      <span>{tekst}</span>
    </p>
  );
}

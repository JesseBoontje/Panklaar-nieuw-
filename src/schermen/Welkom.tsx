import { useState } from "preact/hooks";
import type { Ik } from "../../shared/api.ts";
import { sleutelKnop, sleutelWoord } from "../apparaat.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";
import { foutTekst, inrichten, kanFaceId } from "../sleutel.ts";

/** De allereerste keer: kennismaken en meteen Face ID instellen. */
export function Welkom({ code, opBinnen }: { code: string; opBinnen: (ik: Ik) => void }) {
  const [naam, zetNaam] = useState("");
  const [huis, zetHuis] = useState("");
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const woord = sleutelWoord();
  const kan = kanFaceId();

  async function verstuur(e: Event) {
    e.preventDefault();
    if (bezig) return;
    if (!naam.trim()) return zetFout("Vul eerst je naam in.");
    if (!huis.trim()) return zetFout("Geef het huis nog een naam.");
    zetFout(null);
    zetBezig(true);
    try {
      opBinnen(await inrichten(code, naam, huis));
    } catch (err) {
      zetFout(foutTekst(err, "instellen"));
      zetBezig(false);
    }
  }

  return (
    <main class="scherm midden">
      <Pannetje naam />
      <h2 class="titel">Hoi! Even kennismaken.</h2>
      <form class="sketch card formulier" onSubmit={verstuur} noValidate>
        <label class="veld">
          <span>Hoe heet jij?</span>
          <span class="invoer">
            <input
              name="naam"
              value={naam}
              onInput={(e) => zetNaam(e.currentTarget.value)}
              autocomplete="given-name"
              maxLength={40}
              required
            />
          </span>
        </label>
        <label class="veld">
          <span>Hoe noemen jullie het huis?</span>
          <span class="invoer">
            <input
              name="huis"
              value={huis}
              onInput={(e) => zetHuis(e.currentTarget.value)}
              placeholder="bijvoorbeeld Thuis"
              maxLength={60}
              required
            />
          </span>
        </label>
        <Foutje tekst={fout} />
        <button class="knop groot" type="submit" disabled={bezig || !kan}>
          <Icoon naam="face" />
          {bezig ? "Even geduld…" : `${sleutelKnop()} instellen`}
        </button>
        <p class="zacht met-icoon">
          <Icoon naam="lock" />
          <span>Je logt voortaan in met {woord}. Geen wachtwoord, niets te onthouden.</span>
        </p>
      </form>
      {!kan && <Foutje tekst="Deze browser kan niet inloggen met Face ID. Open Panklaar in Safari op je iPhone." />}
    </main>
  );
}

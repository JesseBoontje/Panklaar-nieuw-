import { useEffect, useState } from "preact/hooks";
import type { Ik, UitnodigingInfo } from "../../shared/api.ts";
import { ApiFout, stuur } from "../api.ts";
import { sleutelKnop, sleutelWoord } from "../apparaat.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";
import { foutTekst, kanFaceId, uitnodigingAannemen } from "../sleutel.ts";

/** Een huisgenoot opent zijn uitnodiging: naam kiezen en Face ID instellen. */
export function Uitnodiging({ code, opBinnen }: { code: string; opBinnen: (ik: Ik) => void }) {
  const [info, zetInfo] = useState<UitnodigingInfo | null>(null);
  const [werktNiet, zetWerktNiet] = useState<string | null>(null);
  const [naam, zetNaam] = useState("");
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const woord = sleutelWoord();
  const kan = kanFaceId();

  useEffect(() => {
    stuur<UitnodigingInfo>("/api/uitnodiging/bekijk", { code })
      .then(zetInfo)
      .catch((err: unknown) =>
        zetWerktNiet(err instanceof ApiFout ? err.message : "Deze uitnodiging kon niet worden geopend."),
      );
  }, [code]);

  async function verstuur(e: Event) {
    e.preventDefault();
    if (bezig) return;
    if (!naam.trim()) return zetFout("Vul eerst je naam in.");
    zetFout(null);
    zetBezig(true);
    try {
      opBinnen(await uitnodigingAannemen(code, naam));
    } catch (err) {
      zetFout(foutTekst(err, "instellen"));
      zetBezig(false);
    }
  }

  if (werktNiet) {
    return (
      <main class="scherm midden">
        <Pannetje naam />
        <h2 class="titel">Deze uitnodiging werkt niet</h2>
        <p class="lead">{werktNiet}</p>
      </main>
    );
  }
  if (!info) return null;

  return (
    <main class="scherm midden">
      <Pannetje naam />
      <h2 class="titel">Welkom bij {info.huis}</h2>
      <p class="lead">{info.van} nodigt je uit. Samen koken: recepten en het weekmenu zijn van het hele huis.</p>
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

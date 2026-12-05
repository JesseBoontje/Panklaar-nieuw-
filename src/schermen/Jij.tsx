import { useEffect, useState } from "preact/hooks";
import type { Huisgenoot, Ik, Koppellink, Uitnodiging } from "../../shared/api.ts";
import { ApiFout, haal, stuur } from "../api.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { GekoppeldeApps } from "../onderdelen/GekoppeldeApps.tsx";
import { Leden } from "../onderdelen/Leden.tsx";
import { MailCode } from "../onderdelen/MailCode.tsx";
import { Gezin } from "./Gezin.tsx";
import { meldingenAan, type MeldingStand, meldingStand } from "../meldingen.ts";

declare const __VERSIE__: string;

function tijdTot(ms: number): string {
  return new Date(ms).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
}

/** Een link die je kopieert of deelt, met hoe lang hij werkt. */
function Deellink({ titel, link, verloopt, uitleg }: { titel: string; link: string; verloopt: number; uitleg: string }) {
  const [gekopieerd, zetGekopieerd] = useState(false);
  async function deel() {
    if (navigator.share) {
      try {
        await navigator.share({ title: titel, url: link });
        return;
      } catch {
        // Gebruiker brak het delen af: dan alleen kopiëren aanbieden.
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      zetGekopieerd(true);
    } catch {
      zetGekopieerd(false);
    }
  }
  return (
    <div class="sketch soft card deellink">
      <p>{uitleg}</p>
      <p class="link-tekst">{link}</p>
      <p class="zacht">Werkt één keer, tot {tijdTot(verloopt)}.</p>
      <button class="knop" type="button" onClick={() => void deel()}>
        <Icoon naam={gekopieerd ? "check" : "deel"} />
        {gekopieerd ? "Gekopieerd" : "Delen of kopiëren"}
      </button>
    </div>
  );
}

export function Jij({ ik, opGewijzigd, opUitgelogd }: { ik: Ik; opGewijzigd: (ik: Ik) => void; opUitgelogd: () => void }) {
  const [leden, zetLeden] = useState<Huisgenoot[]>([]);
  const [uitnodiging, zetUitnodiging] = useState<Uitnodiging | null>(null);
  const [koppellink, zetKoppellink] = useState<Koppellink | null>(null);
  const [mailOpen, zetMailOpen] = useState(false);
  const [bezig, zetBezig] = useState<string | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const eigenaar = ik.rol === "eigenaar";
  const [melding, zetMelding] = useState<MeldingStand | null>(null);
  useEffect(() => {
    void meldingStand().then(zetMelding).catch(() => zetMelding("kan-niet"));
  }, []);

  async function zetMeldingenAan() {
    if (bezig) return;
    zetBezig("meldingen");
    zetFout(null);
    try {
      await meldingenAan();
      zetMelding("aan");
    } catch (err) {
      opFout(err, "Meldingen aanzetten lukte niet.");
    } finally {
      zetBezig(null);
    }
  }

  function opFout(err: unknown, standaard: string) {
    if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
    zetFout(err instanceof ApiFout ? err.message : standaard);
  }

  useEffect(() => {
    haal<{ leden: Huisgenoot[] }>("/api/huis")
      .then((d) => zetLeden(d.leden))
      .catch((err) => opFout(err, "Het huis laden lukte niet."));
  }, []);

  async function doe<T>(wat: string, pad: string, klaar: (d: T) => void) {
    if (bezig) return;
    zetBezig(wat);
    zetFout(null);
    try {
      klaar(await stuur<T>(pad));
    } catch (err) {
      opFout(err, "Dat lukte niet. Probeer het nog eens.");
    } finally {
      zetBezig(null);
    }
  }

  return (
    <main class="scherm">
      <h1 class="groot-titel">Jij</h1>
      <section class="sketch card">
        <p class="naam">{ik.naam}</p>
        <p class="zacht">
          {eigenaar ? "Eigenaar" : "Huisgenoot"} van {ik.huis}
        </p>
      </section>

      <h2 class="kopje">Wie wonen er</h2>
      <section class="sketch card">
        <Leden leden={leden} ikBenEigenaar={eigenaar} opGewijzigd={zetLeden} opUitgelogd={opUitgelogd} />
        {eigenaar && !uitnodiging && (
          <button
            class="knop breed"
            type="button"
            disabled={bezig !== null}
            onClick={() => void doe<Uitnodiging>("uitnodigen", "/api/uitnodigingen", zetUitnodiging)}
          >
            <Icoon naam="plus" />
            {bezig === "uitnodigen" ? "Even geduld…" : "Huisgenoot uitnodigen"}
          </button>
        )}
        {uitnodiging && (
          <Deellink
            titel="Kom in ons Panklaar-huis"
            link={uitnodiging.link}
            verloopt={uitnodiging.verloopt}
            uitleg="Stuur deze link naar je huisgenoot. Die stelt dan zelf Face ID in."
          />
        )}
      </section>

      <h2 class="kopje">Wie eet mee</h2>
      <Gezin opUitgelogd={opUitgelogd} />

      <h2 class="kopje">Inloggen</h2>
      <section class="sketch card">
        {!koppellink ? (
          <button
            class="knop breed"
            type="button"
            disabled={bezig !== null}
            onClick={() => void doe<Koppellink>("koppelen", "/api/koppellink", zetKoppellink)}
          >
            <Icoon naam="link" />
            {bezig === "koppelen" ? "Even geduld…" : "Ander apparaat koppelen"}
          </button>
        ) : (
          <Deellink
            titel="Panklaar op een ander apparaat"
            link={koppellink.link}
            verloopt={koppellink.verloopt}
            uitleg="Open deze link op je andere apparaat. Daar ben je dan meteen binnen."
          />
        )}
        {!mailOpen ? (
          <button class="knop breed leeg" type="button" onClick={() => zetMailOpen(true)}>
            <Icoon naam="mail" />
            {ik.email ? `Reservecode per mail: ${ik.email}` : "Reservecode per mail instellen"}
          </button>
        ) : (
          <MailCode
            doel="instellen"
            beginAdres={ik.email ?? ""}
            opKlaar={(nieuw) => {
              zetMailOpen(false);
              opGewijzigd(nieuw);
            }}
            terug={() => zetMailOpen(false)}
          />
        )}
      </section>

      <h2 class="kopje">Claude</h2>
      <GekoppeldeApps opUitgelogd={opUitgelogd} />

      <h2 class="kopje">Meldingen</h2>
      <section class="sketch card">
        {melding === "aan" && (
          <p class="met-icoon">
            <Icoon naam="check" />
            <span>Aan. Een timer meldt zich ook als je telefoon op slot is.</span>
          </p>
        )}
        {melding === "uit" && (
          <button class="knop breed" type="button" disabled={bezig !== null} onClick={() => void zetMeldingenAan()}>
            <Icoon naam="klok" />
            {bezig === "meldingen" ? "Even geduld…" : "Meldingen aan voor timers"}
          </button>
        )}
        {melding === "beginscherm" && (
          <p class="zacht">Meldingen kunnen alleen als Panklaar op je beginscherm staat: tik op Deel › Zet op beginscherm en open hem daar.</p>
        )}
        {melding === "geweigerd" && <p class="zacht">Meldingen staan uit. Zet ze aan in Instellingen › Meldingen › Panklaar.</p>}
        {melding === "kan-niet" && <p class="zacht">Deze browser kan geen meldingen tonen.</p>}
      </section>

      <Foutje tekst={fout} />

      <button
        class="knop breed leeg"
        type="button"
        disabled={bezig !== null}
        onClick={() => void doe<unknown>("uitloggen", "/api/uitloggen", opUitgelogd)}
      >
        <Icoon naam="uit" />
        Uitloggen op dit apparaat
      </button>
      <p class="zacht versie">Versie {__VERSIE__}</p>
    </main>
  );
}

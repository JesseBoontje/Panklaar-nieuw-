import { useEffect, useState } from "preact/hooks";
import type { Ik } from "../../shared/api.ts";
import { sleutelWoord } from "../apparaat.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { MailCode } from "../onderdelen/MailCode.tsx";
import { Pannetje } from "../onderdelen/Pannetje.tsx";
import { bereidInloggenVoor, foutTekst, inloggen, kanFaceId } from "../sleutel.ts";

interface Props {
  melding: string | null;
  /** Binnen met Face ID. */
  opBinnen: (ik: Ik) => void;
  /** Binnen met een mailcode: dan heeft dit apparaat misschien nog geen Face ID. */
  opBinnenViaMail: (ik: Ik) => void;
}

export function Inloggen({ melding, opBinnen, opBinnenViaMail }: Props) {
  const [bezig, zetBezig] = useState(false);
  const [metMail, zetMetMail] = useState(false);
  const [fout, zetFout] = useState<string | null>(melding);
  const woord = sleutelWoord();
  const kan = kanFaceId();

  useEffect(() => {
    if (kan) void bereidInloggenVoor();
  }, [kan]);

  async function login() {
    if (bezig) return;
    zetFout(null);
    zetBezig(true);
    try {
      opBinnen(await inloggen());
    } catch (err) {
      zetFout(foutTekst(err, "inloggen"));
      zetBezig(false);
      void bereidInloggenVoor();
    }
  }

  return (
    <main class="scherm midden">
      <Pannetje naam />
      <h2 class="titel">Welkom terug</h2>
      <p class="lead">Log in met je gezicht. Geen wachtwoord nodig.</p>
      <div class="acties">
        {metMail ? (
          <MailCode doel="inloggen" opKlaar={opBinnenViaMail} terug={() => zetMetMail(false)} />
        ) : (
          <>
            <button class="knop groot" type="button" onClick={login} disabled={bezig || !kan}>
              <Icoon naam="face" />
              {bezig ? "Even kijken…" : `Inloggen met ${woord}`}
            </button>
            <Foutje tekst={fout} />
            {!kan && <Foutje tekst="Deze browser kan niet inloggen met Face ID. Open Panklaar in Safari op je iPhone." />}
            <button class="knop leeg" type="button" onClick={() => zetMetMail(true)} disabled={bezig}>
              <Icoon naam="mail" />
              Inloggen met een code per mail
            </button>
          </>
        )}
      </div>
      <div class="sketch soft card tip">
        <Icoon naam="link" />
        <p>
          <b>Nieuw apparaat?</b> Open Panklaar waar je al bent ingelogd en kies <i>Jij</i>, dan{" "}
          <i>Ander apparaat koppelen</i>.
        </p>
      </div>
    </main>
  );
}

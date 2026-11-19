import { useEffect, useRef, useState } from "preact/hooks";
import type { Ik, Poging } from "../../shared/api.ts";
import { ApiFout, stuur } from "../api.ts";
import { Foutje } from "./Foutje.tsx";
import { Icoon } from "./Icoon.tsx";

interface Props {
  /** Inloggen met een code, of je mailadres instellen (bevestigen met een code). */
  doel: "inloggen" | "instellen";
  opKlaar: (ik: Ik) => void;
  terug: () => void;
  beginAdres?: string;
}

const PADEN = {
  inloggen: { aanvragen: "/api/mailcode/aanvragen", controleren: "/api/mailcode/inloggen" },
  instellen: { aanvragen: "/api/mail/instellen", controleren: "/api/mail/bevestigen" },
} as const;

function foutVan(err: unknown): string {
  return err instanceof ApiFout ? err.message : "Dat lukte niet. Probeer het nog eens.";
}

/** Twee stappen: mailadres invullen, dan de code uit de mail. */
export function MailCode({ doel, opKlaar, terug, beginAdres = "" }: Props) {
  const [stap, zetStap] = useState<"adres" | "code">("adres");
  const [adres, zetAdres] = useState(beginAdres);
  const [code, zetCode] = useState("");
  const [poging, zetPoging] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const laatst = useRef("");
  const codeVeld = useRef<HTMLInputElement>(null);

  async function vraagCode(e?: Event) {
    e?.preventDefault();
    if (bezig) return;
    if (!adres.trim()) return zetFout("Vul je mailadres in.");
    zetFout(null);
    zetBezig(true);
    try {
      const antwoord = await stuur<Poging>(PADEN[doel].aanvragen, { email: adres });
      zetPoging(antwoord.poging);
      zetCode("");
      laatst.current = "";
      zetStap("code");
    } catch (err) {
      zetFout(foutVan(err));
    } finally {
      zetBezig(false);
    }
  }

  async function controleer(waarde: string) {
    if (bezig || !poging) return;
    const schoon = waarde.replace(/\D/g, "");
    if (schoon.length !== 6) return zetFout("De code heeft zes cijfers.");
    laatst.current = schoon;
    zetFout(null);
    zetBezig(true);
    try {
      const { ik } = await stuur<{ ik: Ik }>(PADEN[doel].controleren, { poging, code: schoon });
      opKlaar(ik);
    } catch (err) {
      zetFout(foutVan(err));
      zetBezig(false);
    }
  }

  useEffect(() => {
    if (stap === "code") codeVeld.current?.focus();
  }, [stap]);

  // Zes cijfers ingevuld (of automatisch uit de mail gehaald): meteen controleren.
  useEffect(() => {
    const schoon = code.replace(/\D/g, "");
    if (stap === "code" && schoon.length === 6 && schoon !== laatst.current) void controleer(schoon);
  }, [code, stap]);

  if (stap === "adres") {
    return (
      <form class="mailcode" onSubmit={vraagCode} noValidate>
        <label class="veld">
          <span>{doel === "inloggen" ? "Je mailadres" : "Mailadres voor inlogcodes"}</span>
          <span class="invoer">
            <input
              type="email"
              name="email"
              value={adres}
              onInput={(e) => zetAdres(e.currentTarget.value)}
              autocomplete="email"
              inputMode="email"
              autoCapitalize="off"
              spellcheck={false}
              maxLength={254}
            />
          </span>
        </label>
        <Foutje tekst={fout} />
        <button class="knop" type="submit" disabled={bezig}>
          <Icoon naam="mail" />
          {bezig ? "Even geduld…" : "Stuur mij een code"}
        </button>
        <button class="knop leeg" type="button" onClick={terug} disabled={bezig}>
          Terug
        </button>
      </form>
    );
  }

  return (
    <form
      class="mailcode"
      onSubmit={(e) => {
        e.preventDefault();
        void controleer(code);
      }}
      noValidate
    >
      <p class="uitleg">
        {doel === "inloggen" ? "Als dit adres bij Panklaar hoort, staat er nu een code in je mail." : "Er staat een code in je mail."}{" "}
        Kijk in <b>{adres.trim().toLowerCase()}</b>, ook bij spam.
      </p>
      <label class="veld">
        <span>Code uit de mail</span>
        <span class="invoer">
          <input
            class="code-invoer"
            name="code"
            value={code}
            onInput={(e) => zetCode(e.currentTarget.value.replace(/\D/g, "").slice(0, 6))}
            ref={codeVeld}
            autocomplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="······"
          />
        </span>
      </label>
      <Foutje tekst={fout} />
      <button class="knop" type="submit" disabled={bezig}>
        <Icoon naam="check" />
        {bezig ? "Even kijken…" : doel === "inloggen" ? "Inloggen" : "Bevestigen"}
      </button>
      <button
        class="knop leeg"
        type="button"
        disabled={bezig}
        onClick={() => {
          zetFout(null);
          zetStap("adres");
        }}
      >
        Andere code of ander adres
      </button>
    </form>
  );
}

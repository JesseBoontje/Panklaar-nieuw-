import { useEffect, useState } from "preact/hooks";
import type { Recept } from "../../shared/api.ts";
import { kiesBeweging } from "../../shared/beweging.ts";
import { fmtNum } from "../../shared/ingredient.ts";
import { ovenTip, receptAntwoord, schaalStap, stapHoeveelheden, stapTimer } from "../../shared/kookstap.ts";
import { ApiFout, stuur } from "../api.ts";
import { scaleIng } from "../../shared/ingredient.ts";
import { type Gezinslid, waarschuwingen } from "../../shared/gezin.ts";
import { Beweging } from "../beweging/Beweging.tsx";
import { Waarschuwingen } from "../schermen/Gezin.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { luister, resterend, stopTimer, type Timer, timers, zetTimer } from "../timers.ts";

/** Houdt het scherm aan zolang de kookstand open is (waar de browser dat kan). */
function useSchermAan(): void {
  useEffect(() => {
    let slot: WakeLockSentinel | null = null;
    let weg = false;
    const vraag = async () => {
      try {
        if (!weg && document.visibilityState === "visible" && "wakeLock" in navigator) {
          const nieuw = await navigator.wakeLock.request("screen");
          // Al gesloten terwijl het verzoek liep: meteen weer vrijgeven.
          if (weg) void nieuw.release().catch(() => undefined);
          else slot = nieuw;
        }
      } catch {
        slot = null;
      }
    };
    void vraag();
    const opZicht = () => void vraag();
    document.addEventListener("visibilitychange", opZicht);
    return () => {
      weg = true;
      document.removeEventListener("visibilitychange", opZicht);
      void slot?.release().catch(() => undefined);
    };
  }, []);
}

export function useTimers(): Timer[] {
  const [lijst, zetLijst] = useState<Timer[]>(timers());
  const [, zetTik] = useState(0);
  useEffect(() => {
    const uit = luister(zetLijst);
    const klok = setInterval(() => zetTik((n) => n + 1), 1000);
    return () => {
      uit();
      clearInterval(klok);
    };
  }, []);
  return lijst;
}

/** Een getekende ring die leegloopt. */
function Ring({ t }: { t: Timer }) {
  const totaal = t.minuten * 60_000;
  const over = Math.max(0, Math.min(1, (t.eind - Date.now()) / totaal));
  const omtrek = 2 * Math.PI * 20;
  return (
    <svg class="ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle class="ring-bak" cx="24" cy="24" r="20" />
      <circle class="ring-tijd" cx="24" cy="24" r="20" stroke-dasharray={`${omtrek * over} ${omtrek}`} transform="rotate(-90 24 24)" />
    </svg>
  );
}

export function TimerRij({ t }: { t: Timer }) {
  return (
    <li class={t.afgegaan ? "sketch soft card timer klaar" : "sketch soft card timer"}>
      <Ring t={t} />
      <span class="timer-tekst">
        <b>{t.label}</b>
        <span class="timer-tijd" aria-live="off">
          {t.afgegaan ? "klaar" : resterend(t)}
        </span>
      </span>
      <button class="knop klein leeg" type="button" onClick={() => stopTimer(t.id)} aria-label={`Timer ${t.label} stoppen`}>
        {t.afgegaan ? "Uit" : "Stop"}
      </button>
    </li>
  );
}

/** De kookstand: één stap groot, met plaatje, hoeveelheden, timer en een kijkje naar de volgende stap. */
export function Kookstand({ recept, factor, gezin = [], opSluit }: { recept: Recept; factor: number; gezin?: Gezinslid[]; opSluit: () => void }) {
  const [i, zetI] = useState(0);
  const lopend = useTimers();
  useSchermAan();
  const stappen = recept.stappen;
  const stap = stappen[i] ?? "";
  const hier = stapHoeveelheden(stap, recept.ingredienten, factor);
  const timer = stapTimer(stap, recept.ingredienten, stappen.slice(0, i));
  const [label, zetLabel] = useState("");
  useEffect(() => {
    const l = timer?.label ?? "";
    zetLabel(l.charAt(0).toLocaleUpperCase("nl-NL") + l.slice(1));
  }, [i]);
  const alGezet = lopend.some((t) => t.recept === `${recept.id}#${i}`);
  const volgende = stappen[i + 1];
  const [vraag, zetVraag] = useState("");
  const [antwoord, zetAntwoord] = useState<{ tekst: string; bron: "recept" | "ai" } | null>(null);
  const [vraagBezig, zetVraagBezig] = useState(false);

  async function stelVraag(e: Event) {
    e.preventDefault();
    const v = vraag.trim();
    if (v.length < 3 || vraagBezig) return;
    // Eerst het recept zelf (werkt ook zonder bereik en kost niets).
    const zelf = receptAntwoord(v, recept.ingredienten.map((r) => scaleIng(r, factor)), stappen.map((s) => schaalStap(s, recept.ingredienten, factor)));
    if (zelf) return zetAntwoord({ tekst: zelf, bron: "recept" });
    zetVraagBezig(true);
    try {
      const { antwoord: a } = await stuur<{ antwoord: string }>("/api/vraag", { recept: recept.id, stap: i, porties: Math.round(recept.porties * factor), vraag: v });
      zetAntwoord({ tekst: a, bron: "ai" });
    } catch (err) {
      zetAntwoord({ tekst: err instanceof ApiFout ? err.message : "Vragen lukte niet. Probeer het nog eens.", bron: "ai" });
    } finally {
      zetVraagBezig(false);
    }
  }
  const laatste = i >= stappen.length - 1;

  return (
    <div class="kookstand" role="dialog" aria-label={`Koken: ${recept.naam}`}>
      <header class="kook-kop">
        <span class="zacht">
          Stap {i + 1} van {stappen.length}
        </span>
        <button class="knop klein leeg" type="button" onClick={opSluit}>
          Sluiten
        </button>
      </header>
      <main class="kook-stap" key={i}>
        <Beweging soort={kiesBeweging(stap)} klasse="groot" />
        <p class="kook-tekst">{schaalStap(stap, recept.ingredienten, factor)}</p>
        {ovenTip(stap, factor) && (
          <p class="met-icoon zacht">
            <Icoon naam="klok" />
            <span>{ovenTip(stap, factor)}</span>
          </p>
        )}
        {hier.length > 0 && (
          <ul class="kook-hoeveel" aria-label="Hoeveelheden bij deze stap">
            {hier.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        <Waarschuwingen lijst={waarschuwingen(recept, gezin).filter((w) => w.stap === i || (i === 0 && w.stap === -1))} />
        {timer && !alGezet && (
          <div class="kook-timer">
            <label class="veld">
              <span>Timer voor</span>
              <span class="invoer">
                <input value={label} maxLength={40} onInput={(e) => zetLabel(e.currentTarget.value)} />
              </span>
            </label>
            <button class="knop breed" type="button" onClick={() => zetTimer(label, timer.minuten, `${recept.id}#${i}`)}>
              <Icoon naam="klok" />
              Zet timer · {fmtNum(timer.minuten)} min
            </button>
          </div>
        )}
        {lopend.length > 0 && (
          <ul class="timers" aria-label="Lopende timers">
            {lopend.map((t) => (
              <TimerRij key={t.id} t={t} />
            ))}
          </ul>
        )}
        <form class="kook-vraag" onSubmit={(e) => void stelVraag(e)}>
          <span class="invoer groei">
            <input aria-label="Vraag over het recept" placeholder="Vraag iets, bijv. hoeveel rijst?" maxLength={300} value={vraag} onInput={(e) => zetVraag(e.currentTarget.value)} />
          </span>
          <button class="knop rond" type="submit" aria-label="Vragen" disabled={vraagBezig || vraag.trim().length < 3}>
            <Icoon naam={vraagBezig ? "klok" : "stuur"} />
          </button>
        </form>
        {antwoord && (
          <div class="sketch soft card kook-antwoord" role="status">
            <p class="antwoord-tekst">{antwoord.tekst}</p>
            <div class="rij">
              <span class="zacht klein-tekst">{antwoord.bron === "recept" ? "Uit het recept" : "Antwoord van de AI"}</span>
              <button class="knop klein leeg" type="button" onClick={() => { zetAntwoord(null); zetVraag(""); }}>
                Weg
              </button>
            </div>
          </div>
        )}
        {volgende && (
          <aside class="kook-straks">
            <span class="zacht">Straks · stap {i + 2}</span>
            <p>{schaalStap(volgende, recept.ingredienten, factor)}</p>
          </aside>
        )}
      </main>
      <footer class="kook-voet">
        <button class="knop" type="button" disabled={i === 0} onClick={() => zetI(i - 1)}>
          <Icoon naam="terug" />
          Vorige
        </button>
        <button class="knop groot" type="button" onClick={() => (laatste ? opSluit() : zetI(i + 1))}>
          {laatste ? "Klaar" : "Volgende"}
        </button>
      </footer>
    </div>
  );
}

import { useEffect, useState } from "preact/hooks";
import type { Ik, Status } from "../shared/api.ts";
import { ApiFout, haal, stuur, wisKopieen, zetKopieEigenaar } from "./api.ts";
import { TimerRij, useTimers } from "./kookstand/Kookstand.tsx";
import { controleer, signaal } from "./timers.ts";
import { Bericht } from "./schermen/Bericht.tsx";
import { Gekoppeld } from "./schermen/Gekoppeld.tsx";
import { Inloggen } from "./schermen/Inloggen.tsx";
import { Jij } from "./schermen/Jij.tsx";
import { type ReceptBegin, Recepten } from "./schermen/Recepten.tsx";
import { Thuis } from "./schermen/Thuis.tsx";
import { bewaarVerzoek, openVerzoek, Toestaan } from "./schermen/Toestaan.tsx";
import { Week } from "./schermen/Week.tsx";
import { Uitnodiging } from "./schermen/Uitnodiging.tsx";
import { Welkom } from "./schermen/Welkom.tsx";
import { Navigatie, type Tab } from "./onderdelen/Navigatie.tsx";
import { Pannetje } from "./onderdelen/Pannetje.tsx";

type Stand =
  | { soort: "laden" }
  | { soort: "offline" }
  | { soort: "welkom"; code: string }
  | { soort: "uitnodiging"; code: string }
  | { soort: "nietIngericht" }
  | { soort: "inloggen"; melding: string | null }
  | { soort: "gekoppeld"; ik: Ik }
  | { soort: "binnen"; ik: Ik }
  | { soort: "toestaan"; ik: Ik; verzoek: string };

type Soort = "welkom" | "uitnodiging" | "koppel" | "verzoek";

/** Leest een code uit het adres (#welkom=…, #uitnodiging=…, #koppel=…, #verzoek=…) en haalt hem daarna weg. */
function codeUitAdres(): { soort: Soort; code: string } | null {
  // De welkomstcode kiest Jesse zelf: spaties en andere tekens mogen, dus alles na het =-teken telt.
  const m = /^#(welkom|uitnodiging|koppel|verzoek)=(.+)$/i.exec(location.hash);
  if (!m?.[1] || !m[2]) return null;
  let code = m[2];
  try {
    code = decodeURIComponent(code);
  } catch {
    // Geen geldige %-codering: gebruik de tekst zoals hij is.
  }
  code = code.trim();
  history.replaceState(null, "", location.pathname + location.search);
  if (code.length < 1 || code.length > 200) return null;
  return { soort: m[1].toLowerCase() as Soort, code };
}

export function App() {
  const [stand, zetStand] = useState<Stand>({ soort: "laden" });
  const [tab, zetTab] = useState<Tab>("thuis");
  const [receptBegin, zetReceptBegin] = useState<ReceptBegin>({ soort: "lijst" });
  // Elke keer dat je naar Recepten gaat, begint dat scherm opnieuw (key).
  const [receptSleutel, zetReceptSleutel] = useState(0);
  const naarRecepten = (b: ReceptBegin) => {
    zetReceptBegin(b);
    zetReceptSleutel((n) => n + 1);
    zetTab("recepten");
  };

  async function begin() {
    const uitAdres = codeUitAdres();
    // Een koppelverzoek van Claude (B7): bewaren tot na het inloggen.
    if (uitAdres?.soort === "verzoek") {
      if (/^[A-Za-z0-9_-]{16,64}$/.test(uitAdres.code)) bewaarVerzoek(uitAdres.code);
    }
    if (uitAdres?.soort === "welkom") return zetStand({ soort: "welkom", code: uitAdres.code });
    if (uitAdres?.soort === "uitnodiging") return zetStand({ soort: "uitnodiging", code: uitAdres.code });
    if (uitAdres?.soort === "koppel") {
      try {
        const { ik } = await stuur<{ ik: Ik }>("/api/koppelen", { code: uitAdres.code });
        return zetStand({ soort: "gekoppeld", ik });
      } catch (err) {
        if (err instanceof ApiFout && err.status === 0) return zetStand({ soort: "offline" });
        return zetStand({ soort: "inloggen", melding: err instanceof ApiFout ? err.message : null });
      }
    }
    try {
      const s = await haal<Status>("/api/status");
      if (s.ik) return binnen(s.ik);
      zetStand(s.ingericht ? { soort: "inloggen", melding: null } : { soort: "nietIngericht" });
    } catch {
      zetStand({ soort: "offline" });
    }
  }

  // Timers bewaken, ook als de kookstand dicht is: bij nul een signaal.
  const lopend = useTimers();
  useEffect(() => {
    const klok = setInterval(() => {
      if (controleer().length) signaal();
    }, 1000);
    return () => clearInterval(klok);
  }, []);
  const afgegaan = lopend.filter((t) => t.afgegaan);

  useEffect(() => {
    void begin();
    // Een link in een tabblad dat al open is (alleen het #-deel verandert): opnieuw beginnen.
    const opHash = () => {
      if (location.hash) void begin();
    };
    window.addEventListener("hashchange", opHash);
    return () => window.removeEventListener("hashchange", opHash);
  }, []);

  const binnen = (ik: Ik) => {
    zetKopieEigenaar(ik.id);
    const verzoek = openVerzoek();
    zetStand(verzoek ? { soort: "toestaan", ik, verzoek } : { soort: "binnen", ik });
  };
  const uitgelogd = () => {
    wisKopieen();
    zetTab("thuis");
    zetStand({ soort: "inloggen", melding: null });
  };

  switch (stand.soort) {
    case "laden":
      return (
        <main class="scherm midden" aria-busy="true">
          <Pannetje naam />
        </main>
      );
    case "offline":
      return (
        <Bericht titel="Geen verbinding">
          <p class="lead">Panklaar kan de server niet bereiken. Controleer je internet.</p>
          <button class="knop groot" type="button" onClick={() => void begin()}>
            Probeer opnieuw
          </button>
        </Bericht>
      );
    case "welkom":
      return <Welkom code={stand.code} opBinnen={binnen} />;
    case "uitnodiging":
      return <Uitnodiging code={stand.code} opBinnen={binnen} />;
    case "nietIngericht":
      return (
        <Bericht titel="Nog niet ingericht">
          <p class="lead">Open Panklaar de eerste keer met de welkomstlink. Daarna log je in met Face ID.</p>
        </Bericht>
      );
    case "inloggen":
      return (
        <Inloggen melding={stand.melding} opBinnen={binnen} opBinnenViaMail={(ik) => zetStand({ soort: "gekoppeld", ik })} />
      );
    case "toestaan":
      return (
        <Toestaan
          verzoek={stand.verzoek}
          klaar={() => {
            bewaarVerzoek(null);
            history.replaceState(null, "", "/");
            zetStand({ soort: "binnen", ik: stand.ik });
          }}
          opUitgelogd={uitgelogd}
        />
      );
    case "gekoppeld":
      return <Gekoppeld ik={stand.ik} verder={() => binnen(stand.ik)} />;
    case "binnen":
      return (
        <div class="telefoon">
          {tab === "thuis" && <Thuis ik={stand.ik} naarRecepten={naarRecepten} />}
          {tab === "recepten" && <Recepten key={receptSleutel} begin={receptBegin} opUitgelogd={uitgelogd} />}
          {tab === "week" && <Week ikId={stand.ik.id} opUitgelogd={uitgelogd} opOpenRecept={(id) => naarRecepten({ soort: "bekijk", id })} />}
          {tab === "jij" && <Jij ik={stand.ik} opGewijzigd={binnen} opUitgelogd={uitgelogd} />}
          {afgegaan.length > 0 && (
            <ul class="timers timer-melding" role="alert">
              {afgegaan.map((t) => (
                <TimerRij key={t.id} t={t} />
              ))}
            </ul>
          )}
          <Navigatie tab={tab} kies={(t) => (t === "recepten" ? naarRecepten({ soort: "lijst" }) : zetTab(t))} />
        </div>
      );
  }
}

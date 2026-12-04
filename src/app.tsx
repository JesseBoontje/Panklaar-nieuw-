import { useEffect, useState } from "preact/hooks";
import type { Ik, Status } from "../shared/api.ts";
import { ApiFout, haal, stuur } from "./api.ts";
import { Bericht } from "./schermen/Bericht.tsx";
import { Gekoppeld } from "./schermen/Gekoppeld.tsx";
import { Inloggen } from "./schermen/Inloggen.tsx";
import { Jij } from "./schermen/Jij.tsx";
import { Thuis } from "./schermen/Thuis.tsx";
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
  | { soort: "binnen"; ik: Ik };

/** Leest een code uit het adres (#welkom=…, #uitnodiging=…, #koppel=…) en haalt hem daarna weg. */
function codeUitAdres(): { soort: "welkom" | "uitnodiging" | "koppel"; code: string } | null {
  const m = /^#(welkom|uitnodiging|koppel)=([A-Za-z0-9_-]{8,200})$/.exec(location.hash);
  if (!m?.[1] || !m[2]) return null;
  history.replaceState(null, "", location.pathname + location.search);
  return { soort: m[1] as "welkom" | "uitnodiging" | "koppel", code: m[2] };
}

export function App() {
  const [stand, zetStand] = useState<Stand>({ soort: "laden" });
  const [tab, zetTab] = useState<Tab>("thuis");

  async function begin() {
    const uitAdres = codeUitAdres();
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
      if (s.ik) return zetStand({ soort: "binnen", ik: s.ik });
      zetStand(s.ingericht ? { soort: "inloggen", melding: null } : { soort: "nietIngericht" });
    } catch {
      zetStand({ soort: "offline" });
    }
  }

  useEffect(() => {
    void begin();
  }, []);

  const binnen = (ik: Ik) => zetStand({ soort: "binnen", ik });
  const uitgelogd = () => {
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
    case "gekoppeld":
      return <Gekoppeld ik={stand.ik} verder={() => binnen(stand.ik)} />;
    case "binnen":
      return (
        <div class="telefoon">
          {tab === "thuis" ? (
            <Thuis ik={stand.ik} />
          ) : (
            <Jij ik={stand.ik} opGewijzigd={binnen} opUitgelogd={uitgelogd} />
          )}
          <Navigatie tab={tab} kies={zetTab} />
        </div>
      );
  }
}

import { useEffect, useState } from "preact/hooks";
import type { Huisgenoot, ReceptKaart } from "../../shared/api.ts";
import { ApiFout, haalMetKopie, stuur, wis, zet } from "../api.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";

interface PlanDag {
  dag: string;
  recept: string;
  receptNaam: string;
  kok: string | null;
  kokNaam: string | null;
  porties: number;
}
interface BoodschapRij {
  id: string;
  tekst: string;
  gerecht: string;
  gedaan: boolean;
}
interface VoorraadRij {
  id: string;
  naam: string;
}

/** JJJJ-MM-DD in de tijd van de telefoon. */
export function dagTekst(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function plus(dag: string, n: number): string {
  const [j, m, d] = dag.split("-").map(Number);
  return dagTekst(new Date(j ?? 2000, (m ?? 1) - 1, (d ?? 1) + n));
}
function mooieDag(dag: string, vandaag: string): string {
  if (dag === vandaag) return "Vandaag";
  if (dag === plus(vandaag, 1)) return "Morgen";
  const [j, m, d] = dag.split("-").map(Number);
  return new Date(j ?? 2000, (m ?? 1) - 1, d ?? 1).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "short" });
}

/** Week: zeven dagen plannen, de boodschappenlijst en de voorraad. */
export function Week({ ikId, opUitgelogd, opOpenRecept }: { ikId: string; opUitgelogd: () => void; opOpenRecept: (id: string) => void }) {
  const vandaag = dagTekst(new Date());
  const [plan, zetPlan] = useState<PlanDag[]>([]);
  const [recepten, zetRecepten] = useState<ReceptKaart[]>([]);
  const [leden, zetLeden] = useState<Huisgenoot[]>([]);
  const [lijst, zetLijst] = useState<BoodschapRij[]>([]);
  const [voorraad, zetVoorraad] = useState<VoorraadRij[]>([]);
  const [open, zetOpen] = useState<string | null>(null);
  const [keuze, zetKeuze] = useState<{ recept: string; kok: string; porties: number }>({ recept: "", kok: ikId, porties: 2 });
  const [nieuweBoodschap, zetNieuweBoodschap] = useState("");
  const [nieuweVoorraad, zetNieuweVoorraad] = useState("");
  const [melding, zetMelding] = useState<string | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);

  function opFout(err: unknown) {
    if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
    zetFout(err instanceof ApiFout ? err.message : "Dat lukte niet. Probeer het nog eens.");
  }

  async function laad() {
    try {
      const [w, r, h, b, v] = await Promise.all([
        haalMetKopie<{ week: PlanDag[] }>(`/api/week?van=${vandaag}`),
        haalMetKopie<{ recepten: ReceptKaart[] }>("/api/recepten"),
        haalMetKopie<{ leden: Huisgenoot[] }>("/api/huis"),
        haalMetKopie<{ lijst: BoodschapRij[] }>("/api/boodschappen"),
        haalMetKopie<{ voorraad: VoorraadRij[] }>("/api/voorraad"),
      ]);
      zetPlan(w.week);
      zetRecepten(r.recepten);
      zetLeden(h.leden);
      zetLijst(b.lijst);
      zetVoorraad(v.voorraad);
    } catch (err) {
      opFout(err);
    }
  }
  useEffect(() => {
    void laad();
  }, []);

  async function doe(werk: () => Promise<void>) {
    if (bezig) return;
    zetBezig(true);
    zetFout(null);
    try {
      await werk();
    } catch (err) {
      opFout(err);
    } finally {
      zetBezig(false);
    }
  }

  function openDag(dag: string) {
    const p = plan.find((x) => x.dag === dag);
    const eerste = recepten[0];
    zetKeuze({ recept: p?.recept ?? eerste?.id ?? "", kok: p?.kok ?? ikId, porties: p?.porties ?? eerste?.porties ?? 2 });
    zetOpen(dag);
  }

  const dagen = Array.from({ length: 7 }, (_, i) => plus(vandaag, i));
  const openLijst = lijst.filter((b) => !b.gedaan);
  const gedaan = lijst.filter((b) => b.gedaan);

  return (
    <main class="scherm">
      <h1 class="groot-titel">Week</h1>
      <Foutje tekst={fout} />
      {melding && (
        <p class="sketch soft card" role="status">
          {melding}
        </p>
      )}

      <ul class="week">
        {dagen.map((dag) => {
          const p = plan.find((x) => x.dag === dag);
          return (
            <li key={dag} class="sketch card weekdag">
              <div class="weekdag-kop">
                <b>{mooieDag(dag, vandaag)}</b>
                <button class="knop klein leeg" type="button" onClick={() => (open === dag ? zetOpen(null) : openDag(dag))}>
                  {p ? "Wijzig" : "Plan"}
                </button>
              </div>
              {p && open !== dag && (
                <button type="button" class="weekdag-recept" onClick={() => opOpenRecept(p.recept)}>
                  {p.receptNaam}
                  <span class="zacht">
                    {" "}
                    · {p.porties} porties{p.kokNaam ? ` · ${p.kokNaam} kookt` : ""}
                  </span>
                </button>
              )}
              {open === dag && (
                <div class="formulier">
                  {recepten.length === 0 ? (
                    <p class="zacht">Maak eerst een recept.</p>
                  ) : (
                    <>
                      <label class="veld">
                        <span>Recept</span>
                        <span class="invoer">
                          <select
                            value={keuze.recept}
                            onChange={(e) => {
                              const r = recepten.find((x) => x.id === e.currentTarget.value);
                              zetKeuze({ ...keuze, recept: e.currentTarget.value, porties: r?.porties ?? keuze.porties });
                            }}
                          >
                            {recepten.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.naam}
                              </option>
                            ))}
                          </select>
                        </span>
                      </label>
                      <div class="naast">
                        <label class="veld">
                          <span>Wie kookt</span>
                          <span class="invoer">
                            <select value={keuze.kok} onChange={(e) => zetKeuze({ ...keuze, kok: e.currentTarget.value })}>
                              {leden.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.naam}
                                </option>
                              ))}
                            </select>
                          </span>
                        </label>
                        <div class="veld">
                          <span>Porties</span>
                          <div class="porties">
                            <button class="knop rond" type="button" aria-label="Minder porties" disabled={keuze.porties <= 1} onClick={() => zetKeuze({ ...keuze, porties: keuze.porties - 1 })}>
                              <Icoon naam="min" />
                            </button>
                            <b>{keuze.porties}</b>
                            <button class="knop rond" type="button" aria-label="Meer porties" disabled={keuze.porties >= 24} onClick={() => zetKeuze({ ...keuze, porties: keuze.porties + 1 })}>
                              <Icoon naam="plus" />
                            </button>
                          </div>
                        </div>
                      </div>
                      <div class="rij">
                        <button
                          class="knop"
                          type="button"
                          disabled={bezig}
                          onClick={() =>
                            void doe(async () => {
                              await zet(`/api/week/${dag}`, { recept: keuze.recept, kok: keuze.kok || null, porties: keuze.porties });
                              zetOpen(null);
                              await laad();
                            })
                          }
                        >
                          <Icoon naam="check" />
                          Bewaren
                        </button>
                        {p && (
                          <button
                            class="knop leeg"
                            type="button"
                            disabled={bezig}
                            onClick={() =>
                              void doe(async () => {
                                await wis(`/api/week/${dag}`);
                                zetOpen(null);
                                await laad();
                              })
                            }
                          >
                            Leeg
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button
        class="knop groot"
        type="button"
        disabled={bezig || plan.length === 0}
        onClick={() =>
          void doe(async () => {
            const d = await stuur<{ lijst: BoodschapRij[]; overgeslagen: number; nieuw: number; alOpLijst: number }>("/api/boodschappen/week", { van: vandaag });
            zetLijst(d.lijst);
            zetMelding(
              d.nieuw === 0
                ? "Alles van deze week stond al op de boodschappenlijst."
                : `${d.nieuw} dag(en) op de boodschappenlijst gezet.${d.overgeslagen ? ` ${d.overgeslagen} ingrediënt(en) overgeslagen: staat in de voorraad.` : ""}${d.alOpLijst ? ` ${d.alOpLijst} dag(en) stonden er al op.` : ""}`,
            );
          })
        }
      >
        <Icoon naam="lijst" />
        Week naar boodschappen
      </button>

      <h2 class="kopje">Boodschappen</h2>
      <section class="sketch card">
        <form
          class="rij invoer-rij"
          onSubmit={(e) => {
            e.preventDefault();
            const t = nieuweBoodschap.trim();
            if (!t) return;
            void doe(async () => {
              zetLijst((await stuur<{ lijst: BoodschapRij[] }>("/api/boodschappen", { regels: [t] })).lijst);
              zetNieuweBoodschap("");
            });
          }}
        >
          <span class="invoer groei">
            <input aria-label="Boodschap toevoegen" placeholder="bijv. 1 l melk" maxLength={160} value={nieuweBoodschap} onInput={(e) => zetNieuweBoodschap(e.currentTarget.value)} />
          </span>
          <button class="knop rond" type="submit" aria-label="Toevoegen" disabled={bezig}>
            <Icoon naam="plus" />
          </button>
        </form>
        {lijst.length === 0 && <p class="zacht">De lijst is leeg.</p>}
        <ul class="boodschappen">
          {[...openLijst, ...gedaan].map((b) => (
            <li key={b.id}>
              <label class={b.gedaan ? "vinkje gedaan" : "vinkje"}>
                <input
                  type="checkbox"
                  checked={b.gedaan}
                  onChange={(e) => {
                    const aan = e.currentTarget.checked;
                    // Meteen zichtbaar afvinken; de server bevestigt daarna.
                    zetLijst((l) => l.map((x) => (x.id === b.id ? { ...x, gedaan: aan } : x)));
                    void zet<{ lijst: BoodschapRij[] }>(`/api/boodschappen/${b.id}`, { gedaan: aan })
                      .then((d) => zetLijst(d.lijst))
                      .catch((err) => {
                        opFout(err);
                        void laad();
                      });
                  }}
                />
                <span>
                  {b.tekst}
                  {b.gerecht && <span class="zacht"> · {b.gerecht}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
        {gedaan.length > 0 && (
          <div class="acties">
            <button
              class="knop breed"
              type="button"
              disabled={bezig}
              onClick={() =>
                void doe(async () => {
                  const d = await stuur<{ lijst: BoodschapRij[]; voorraad: VoorraadRij[] }>("/api/boodschappen/opruimen", { naarVoorraad: true });
                  zetLijst(d.lijst);
                  zetVoorraad(d.voorraad);
                })
              }
            >
              <Icoon naam="check" />
              Afgevinkt naar voorraad
            </button>
            <button
              class="knop breed leeg"
              type="button"
              disabled={bezig}
              onClick={() => void doe(async () => zetLijst((await stuur<{ lijst: BoodschapRij[] }>("/api/boodschappen/opruimen", { naarVoorraad: false })).lijst))}
            >
              <Icoon naam="prul" />
              Afgevinkt weghalen
            </button>
          </div>
        )}
      </section>

      <h2 class="kopje">Voorraad</h2>
      <section class="sketch card">
        <p class="zacht">Wat hier staat, komt niet op de boodschappenlijst.</p>
        <form
          class="rij invoer-rij"
          onSubmit={(e) => {
            e.preventDefault();
            const t = nieuweVoorraad.trim();
            if (!t) return;
            void doe(async () => {
              zetVoorraad((await stuur<{ voorraad: VoorraadRij[] }>("/api/voorraad", { naam: t })).voorraad);
              zetNieuweVoorraad("");
            });
          }}
        >
          <span class="invoer groei">
            <input aria-label="Voorraad toevoegen" placeholder="bijv. risottorijst" maxLength={60} value={nieuweVoorraad} onInput={(e) => zetNieuweVoorraad(e.currentTarget.value)} />
          </span>
          <button class="knop rond" type="submit" aria-label="In voorraad zetten" disabled={bezig}>
            <Icoon naam="plus" />
          </button>
        </form>
        <div class="chips">
          {voorraad.map((v) => (
            <button
              key={v.id}
              type="button"
              class="chip aan"
              aria-label={`${v.naam} uit voorraad halen`}
              onClick={() => void doe(async () => zetVoorraad((await wis<{ voorraad: VoorraadRij[] }>(`/api/voorraad/${v.id}`)).voorraad))}
            >
              {v.naam} ×
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}

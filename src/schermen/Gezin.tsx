import { useEffect, useState } from "preact/hooks";
import { ALLERGENEN, DISCLAIMER, type Gezinslid, regelsVan, SITUATIES, type Waarschuwing } from "../../shared/gezin.ts";
import { ApiFout, haalMetKopie, stuur, wis, zet } from "../api.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";

const KEUZE_SITUATIES = SITUATIES.filter((s) => s.id !== "none");

export function useGezin(): Gezinslid[] {
  const [leden, zetLeden] = useState<Gezinslid[]>([]);
  useEffect(() => {
    haalMetKopie<{ leden: Gezinslid[] }>("/api/gezin")
      .then((d) => zetLeden(d.leden))
      .catch(() => zetLeden([]));
  }, []);
  return leden;
}

/** "Let op" bij een recept of een kookstap. */
export function Waarschuwingen({ lijst }: { lijst: Waarschuwing[] }) {
  if (!lijst.length) return null;
  return (
    <section class="sketch card waarschuwingen" aria-label="Let op voor wie mee-eet">
      {lijst.map((w) => (
        <div key={w.id} class={w.allergie ? "waarschuwing allergie" : "waarschuwing"}>
          <p class="met-icoon">
            <Icoon naam="alert" />
            <span>
              <b>Let op · {w.wie.join(" en ")}.</b> {w.waarschuwing}
            </span>
          </p>
          <p class="zacht">{w.oplossing}</p>
        </div>
      ))}
      <p class="zacht klein-tekst">{DISCLAIMER}</p>
    </section>
  );
}

const LEEG: Omit<Gezinslid, "id"> = { naam: "", situaties: [], allergenen: [], eigenAllergie: "", eetMee: true, notitie: "" };

function Formulier({ begin, opBewaar, opAnnuleer, opWis }: {
  begin: Omit<Gezinslid, "id">;
  opBewaar: (l: Omit<Gezinslid, "id">) => Promise<void>;
  opAnnuleer: () => void;
  opWis?: () => Promise<void>;
}) {
  const [l, zetL] = useState(begin);
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const wissel = (lijst: string[], id: string) => (lijst.includes(id) ? lijst.filter((x) => x !== id) : [...lijst, id]);

  async function doe(werk: () => Promise<void>) {
    if (bezig) return;
    zetBezig(true);
    zetFout(null);
    try {
      await werk();
    } catch (err) {
      zetFout(err instanceof ApiFout ? err.message : "Dat lukte niet. Probeer het nog eens.");
      zetBezig(false);
    }
  }

  return (
    <form class="formulier gezin-form" onSubmit={(e) => { e.preventDefault(); void doe(() => opBewaar(l)); }} noValidate>
      <label class="veld">
        <span>Naam</span>
        <span class="invoer">
          <input value={l.naam} maxLength={40} onInput={(e) => zetL({ ...l, naam: e.currentTarget.value })} />
        </span>
      </label>
      <fieldset class="veld">
        <legend>Situatie</legend>
        <div class="chips">
          {KEUZE_SITUATIES.map((s) => (
            <button key={s.id} type="button" class={l.situaties.includes(s.id) ? "chip aan" : "chip"} aria-pressed={l.situaties.includes(s.id)}
              onClick={() => zetL({ ...l, situaties: wissel(l.situaties, s.id) })}>
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset class="veld">
        <legend>Allergieën</legend>
        <div class="chips">
          {ALLERGENEN.map((a) => (
            <button key={a.id} type="button" class={l.allergenen.includes(a.id) ? "chip aan" : "chip"} aria-pressed={l.allergenen.includes(a.id)}
              onClick={() => zetL({ ...l, allergenen: wissel(l.allergenen, a.id) })}>
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label class="veld">
        <span>Andere allergieën, met komma's (bijv. kiwi, aardbei)</span>
        <span class="invoer">
          <input value={l.eigenAllergie} maxLength={200} onInput={(e) => zetL({ ...l, eigenAllergie: e.currentTarget.value })} />
        </span>
      </label>
      <label class="vinkje">
        <input type="checkbox" checked={l.eetMee} onChange={(e) => zetL({ ...l, eetMee: e.currentTarget.checked })} />
        <span>Eet mee</span>
      </label>
      <Foutje tekst={fout} />
      <div class="rij">
        <button class="knop" type="submit" disabled={bezig}>
          <Icoon naam="check" />
          Bewaren
        </button>
        <button class="knop leeg" type="button" onClick={opAnnuleer} disabled={bezig}>
          Annuleren
        </button>
      </div>
      {opWis && (
        <button class="knop breed leeg" type="button" disabled={bezig} onClick={() => void doe(opWis)}>
          <Icoon naam="prul" />
          {l.naam || "Gezinslid"} weghalen
        </button>
      )}
    </form>
  );
}

/** "Wie eet mee" in Jij: gezinsleden met situaties en allergieën. */
export function Gezin({ opUitgelogd }: { opUitgelogd: () => void }) {
  const [leden, zetLeden] = useState<Gezinslid[]>([]);
  const [open, zetOpen] = useState<string | null>(null);
  const [fout, zetFout] = useState<string | null>(null);

  useEffect(() => {
    haalMetKopie<{ leden: Gezinslid[] }>("/api/gezin")
      .then((d) => zetLeden(d.leden))
      .catch((err) => {
        if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
        zetFout(err instanceof ApiFout ? err.message : "Gezin laden lukte niet.");
      });
  }, []);

  async function bewaar(id: string | null, l: Omit<Gezinslid, "id">) {
    const d = id ? await zet<{ leden: Gezinslid[] }>(`/api/gezin/${id}`, l) : await stuur<{ leden: Gezinslid[] }>("/api/gezin", l);
    zetLeden(d.leden);
    zetOpen(null);
  }

  return (
    <section class="sketch card">
      <Foutje tekst={fout} />
      <ul class="gezin-lijst">
        {leden.map((m) => {
          const r = regelsVan(m);
          return (
            <li key={m.id}>
              {open === m.id ? (
                <Formulier
                  begin={m}
                  opBewaar={(l) => bewaar(m.id, l)}
                  opAnnuleer={() => zetOpen(null)}
                  opWis={async () => {
                    zetLeden((await wis<{ leden: Gezinslid[] }>(`/api/gezin/${m.id}`)).leden);
                    zetOpen(null);
                  }}
                />
              ) : (
                <button type="button" class="gezin-rij" onClick={() => zetOpen(m.id)} aria-label={`${m.naam} bewerken`}>
                  <span class="wie klein" aria-hidden="true">{m.naam.slice(0, 1).toLocaleUpperCase("nl-NL")}</span>
                  <span class="lid-naam">
                    <b>{m.naam}</b>
                    {!m.eetMee && <span class="zacht"> · eet niet mee</span>}
                    <br />
                    <span class="zacht">
                      {[
                        ...m.situaties.map((s) => SITUATIES.find((x) => x.id === s)?.label ?? s),
                        ...m.allergenen.map((a) => `geen ${ALLERGENEN.find((x) => x.id === a)?.label.toLowerCase() ?? a}`),
                        ...(m.eigenAllergie ? [`geen ${m.eigenAllergie}`] : []),
                      ].join(" · ") || "geen bijzonderheden"}
                    </span>
                    {r.avoid.length > 0 && <span class="zacht klein-tekst"><br />Niet: {r.avoid.slice(0, 2).join("; ")}{r.avoid.length > 2 ? " …" : ""}</span>}
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {open === "nieuw" ? (
        <Formulier begin={LEEG} opBewaar={(l) => bewaar(null, l)} opAnnuleer={() => zetOpen(null)} />
      ) : (
        <button class="knop breed" type="button" onClick={() => zetOpen("nieuw")}>
          <Icoon naam="plus" />
          Gezinslid toevoegen
        </button>
      )}
      <p class="zacht klein-tekst">Alleen jullie huis ziet dit. Het gaat nooit naar Frits.</p>
    </section>
  );
}

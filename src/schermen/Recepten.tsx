import { useEffect, useMemo, useState } from "preact/hooks";
import { type Recept, type ReceptInvoer, type ReceptKaart, SOORTEN, type Soort } from "../../shared/api.ts";
import { kiesBeweging } from "../../shared/beweging.ts";
import { scaleIng } from "../../shared/ingredient.ts";
import { Beweging } from "../beweging/Beweging.tsx";
import { ApiFout, haalMetKopie, stuur, wis, zet } from "../api.ts";
import { Kookstand } from "../kookstand/Kookstand.tsx";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";
import { fotoAdres, stuurFoto } from "../foto.ts";
import { ReceptFormulier } from "./ReceptFormulier.tsx";
import { ReceptInladen } from "./ReceptInladen.tsx";
import { useGezin, Waarschuwingen } from "./Gezin.tsx";
import { waarschuwingen } from "../../shared/gezin.ts";

type Weergave =
  | { soort: "lijst" }
  | { soort: "bekijk"; id: string }
  | { soort: "nieuw"; begin?: ReceptInvoer }
  | { soort: "bewerk"; recept: Recept }
  | { soort: "inladen" };

function foutTekst(err: unknown): string {
  return err instanceof ApiFout ? err.message : "Dat lukte niet. Probeer het nog eens.";
}

/** Recepten: lijst met zoeken en soort, een recept bekijken met porties, maken, bewerken, wissen met Terug. */
export type ReceptBegin = { soort: "lijst" } | { soort: "nieuw" } | { soort: "bekijk"; id: string } | { soort: "inladen" };

export function Recepten({ opUitgelogd, begin }: { opUitgelogd: () => void; begin?: ReceptBegin }) {
  const [weergave, zetWeergave] = useState<Weergave>(begin ?? { soort: "lijst" });
  const [kaarten, zetKaarten] = useState<ReceptKaart[] | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [gewist, zetGewist] = useState<{ id: string; naam: string } | null>(null);

  function opFout(err: unknown) {
    if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
    zetFout(foutTekst(err));
  }

  async function laad() {
    try {
      zetKaarten((await haalMetKopie<{ recepten: ReceptKaart[] }>("/api/recepten")).recepten);
    } catch (err) {
      opFout(err);
    }
  }

  useEffect(() => {
    void laad();
  }, []);

  async function bewaar(invoer: ReceptInvoer, oud?: Recept): Promise<void> {
    const { recept } = oud
      ? await zet<{ recept: Recept }>(`/api/recepten/${oud.id}`, { ...invoer, revisie: oud.revisie })
      : await stuur<{ recept: Recept }>("/api/recepten", invoer);
    await laad();
    zetWeergave({ soort: "bekijk", id: recept.id });
  }

  async function wisRecept(r: Recept) {
    try {
      await wis(`/api/recepten/${r.id}`);
      zetGewist({ id: r.id, naam: r.naam });
      await laad();
      zetWeergave({ soort: "lijst" });
    } catch (err) {
      opFout(err);
    }
  }

  async function zetTerug() {
    if (!gewist) return;
    try {
      await stuur(`/api/recepten/${gewist.id}/terug`);
      zetGewist(null);
      await laad();
    } catch (err) {
      opFout(err);
    }
  }

  if (weergave.soort === "inladen") {
    return (
      <ReceptInladen
        opGevonden={(r) => zetWeergave({ soort: "nieuw", begin: r })}
        opTerug={() => zetWeergave({ soort: "lijst" })}
        opUitgelogd={opUitgelogd}
      />
    );
  }
  if (weergave.soort === "nieuw" || weergave.soort === "bewerk") {
    const oud = weergave.soort === "bewerk" ? weergave.recept : undefined;
    return (
      <ReceptFormulier
        oud={oud}
        begin={weergave.soort === "nieuw" ? weergave.begin : undefined}
        opBewaar={(invoer) => bewaar(invoer, oud)}
        opTerug={() => zetWeergave(oud ? { soort: "bekijk", id: oud.id } : { soort: "lijst" })}
        opUitgelogd={opUitgelogd}
      />
    );
  }
  if (weergave.soort === "bekijk") {
    return (
      <ReceptBekijken
        id={weergave.id}
        opTerug={() => zetWeergave({ soort: "lijst" })}
        opBewerk={(recept) => zetWeergave({ soort: "bewerk", recept })}
        opWis={wisRecept}
        opUitgelogd={opUitgelogd}
      />
    );
  }
  return (
    <main class="scherm">
      <h1 class="groot-titel">Recepten</h1>
      {gewist && (
        <div class="sketch soft card melding" role="status">
          <span>{gewist.naam} is gewist.</span>
          <button class="knop klein" type="button" onClick={() => void zetTerug()}>
            <Icoon naam="terug" />
            Terug
          </button>
        </div>
      )}
      <button class="knop groot" type="button" onClick={() => zetWeergave({ soort: "nieuw" })}>
        <Icoon naam="plus" />
        Nieuw recept
      </button>
      <button class="knop breed leeg" type="button" onClick={() => zetWeergave({ soort: "inladen" })}>
        <Icoon naam="link" />
        Recept inladen (link, foto of tekst)
      </button>
      <Foutje tekst={fout} />
      {kaarten === null ? (
        <p class="zacht midden-tekst">Even laden…</p>
      ) : (
        <Lijst kaarten={kaarten} open={(id) => zetWeergave({ soort: "bekijk", id })} />
      )}
    </main>
  );
}

function Lijst({ kaarten, open }: { kaarten: ReceptKaart[]; open: (id: string) => void }) {
  const [zoek, zetZoek] = useState("");
  const [soort, zetSoort] = useState<Soort | null>(null);
  const zichtbaar = useMemo(() => {
    const z = zoek.trim().toLocaleLowerCase("nl-NL");
    return kaarten.filter((k) => (!soort || k.soort === soort) && (!z || k.naam.toLocaleLowerCase("nl-NL").includes(z)));
  }, [kaarten, zoek, soort]);
  const soorten = SOORTEN.filter((s) => kaarten.some((k) => k.soort === s));

  if (!kaarten.length) {
    return (
      <section class="sketch card leeg-vak">
        <p class="lead">Nog geen recepten.</p>
        <p class="zacht">Tik op Nieuw recept en zet je eerste gerecht erin.</p>
      </section>
    );
  }
  return (
    <>
      <label class="veld zoekveld">
        <span class="verborgen">Zoeken</span>
        <span class="invoer met-icoon-invoer">
          <Icoon naam="zoek" />
          <input type="search" placeholder="Zoek een recept" value={zoek} onInput={(e) => zetZoek(e.currentTarget.value)} />
        </span>
      </label>
      {soorten.length > 1 && (
        <div class="chips" role="group" aria-label="Soort">
          <button type="button" class={soort === null ? "chip aan" : "chip"} onClick={() => zetSoort(null)}>
            alles
          </button>
          {soorten.map((s) => (
            <button key={s} type="button" class={soort === s ? `chip aan soort-${s.replace(/ /g, "-")}` : "chip"} onClick={() => zetSoort(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <ul class="kaartlijst">
        {zichtbaar.map((k) => (
          <li key={k.id}>
            <button type="button" class={`sketch card receptkaart soort-${k.soort.replace(/ /g, "-")}`} onClick={() => open(k.id)}>
              {k.foto && <img class="kaartfoto" src={fotoAdres(k.id, k.foto)} alt="" loading="lazy" />}
              <span class="naam">{k.naam}</span>
              <span class="zacht">
                {k.soort}
                {k.minuten ? ` · ${k.minuten} min` : ""} · {k.porties} {k.porties === 1 ? "portie" : "porties"}
                {k.zichtbaar === "private" ? " · privé" : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!zichtbaar.length && <p class="zacht midden-tekst">Niets gevonden.</p>}
    </>
  );
}

function ReceptBekijken({
  id,
  opTerug,
  opBewerk,
  opWis,
  opUitgelogd,
}: {
  id: string;
  opTerug: () => void;
  opBewerk: (r: Recept) => void;
  opWis: (r: Recept) => Promise<void>;
  opUitgelogd: () => void;
}) {
  const [recept, zetRecept] = useState<Recept | null>(null);
  const [porties, zetPorties] = useState(2);
  const [fout, zetFout] = useState<string | null>(null);
  const [vraagWis, zetVraagWis] = useState(false);
  const [fotoBezig, zetFotoBezig] = useState(false);
  const [koken, zetKoken] = useState(false);
  const [opBoodschappen, zetOpBoodschappen] = useState(false);
  const gezin = useGezin();

  async function kiesFoto(e: Event) {
    const invoer = e.currentTarget as HTMLInputElement;
    const bestand = invoer.files?.[0];
    invoer.value = "";
    if (!bestand || !recept) return;
    zetFotoBezig(true);
    zetFout(null);
    try {
      zetRecept(await stuurFoto(recept.id, bestand));
    } catch (err) {
      if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
      zetFout(foutTekst(err));
    } finally {
      zetFotoBezig(false);
    }
  }

  async function wisFoto() {
    if (!recept) return;
    try {
      zetRecept((await wis<{ recept: Recept }>(`/api/recepten/${recept.id}/foto`)).recept);
    } catch (err) {
      zetFout(foutTekst(err));
    }
  }

  useEffect(() => {
    haalMetKopie<{ recept: Recept }>(`/api/recepten/${id}`)
      .then(({ recept: r }) => {
        zetRecept(r);
        zetPorties(r.porties);
      })
      .catch((err) => {
        if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
        zetFout(foutTekst(err));
      });
  }, [id]);

  const kop = (
    <div class="detail-kop">
      <button class="knop leeg klein" type="button" onClick={opTerug} aria-label="Terug naar recepten">
        <Icoon naam="terug" />
        Recepten
      </button>
    </div>
  );
  if (!recept) {
    return (
      <main class="scherm">
        {kop}
        {fout ? <Foutje tekst={fout} /> : <p class="zacht midden-tekst">Even laden…</p>}
      </main>
    );
  }
  const factor = porties / recept.porties;
  return (
    <main class="scherm">
      {kop}
      {recept.foto && (
        <figure class="receptfoto">
          <img src={fotoAdres(recept.id, recept.foto)} alt={`Foto van ${recept.naam}`} />
        </figure>
      )}
      <h1 class="groot-titel">{recept.naam}</h1>
      <p class="zacht">
        {recept.soort} · {recept.niveau}
        {recept.minuten ? ` · ${recept.minuten} min` : ""}
        {recept.zichtbaar === "private" ? " · privé" : " · van het huis"}
      </p>
      {recept.uitleg && <p class="uitleg-recept">{recept.uitleg}</p>}

      <Waarschuwingen lijst={waarschuwingen(recept, gezin)} />
      <section class="sketch card">
        <div class="porties">
          <span>Porties</span>
          <button class="knop rond" type="button" aria-label="Minder porties" disabled={porties <= 1} onClick={() => zetPorties(porties - 1)}>
            <Icoon naam="min" />
          </button>
          <b aria-live="polite">{porties}</b>
          <button class="knop rond" type="button" aria-label="Meer porties" disabled={porties >= 24} onClick={() => zetPorties(porties + 1)}>
            <Icoon naam="plus" />
          </button>
        </div>
        <h2 class="kopje">Ingrediënten</h2>
        <button
          class="knop breed leeg"
          type="button"
          onClick={() =>
            void stuur("/api/boodschappen", { regels: recept.ingredienten.map((t) => scaleIng(t, factor, { lijst: true })), gerecht: recept.naam })
              .then(() => zetFout(null))
              .then(() => zetOpBoodschappen(true))
              .catch((err) => zetFout(foutTekst(err)))
          }
        >
          <Icoon naam={opBoodschappen ? "check" : "lijst"} />
          {opBoodschappen ? "Op de boodschappenlijst" : "Op de boodschappenlijst zetten"}
        </button>
        <ul class="ingredienten">
          {recept.ingredienten.map((t, i) => (
            <li key={i}>{scaleIng(t, factor)}</li>
          ))}
        </ul>
        {recept.ingredienten.some((t) => scaleIng(t, factor).startsWith("± ")) && (
          <p class="zacht">± = kruiden en bakvet gaan minder hard mee met het aantal personen. Proef zelf.</p>
        )}
      </section>

      {recept.stappen.length > 0 && (
        <button class="knop groot" type="button" onClick={() => zetKoken(true)}>
          <Icoon naam="klok" />
          Koken
        </button>
      )}
      {koken && <Kookstand recept={recept} factor={factor} gezin={gezin} opSluit={() => zetKoken(false)} />}
      {recept.stappen.length > 0 && <h2 class="kopje">Bereiding</h2>}
      <ol class="stappen">
        {recept.stappen.map((t, i) => (
          <li key={i} class="sketch soft card">
            <span class="stapnr">{i + 1}</span>
            <span class="stap-tekst">{t}</span>
            <Beweging soort={kiesBeweging(t)} />
          </li>
        ))}
      </ol>

      <p class="zacht">Gemaakt door {recept.maker}.</p>
      <div class="acties">
        <label class={fotoBezig ? "knop breed leeg bezig" : "knop breed leeg"}>
          <Icoon naam="camera" />
          {fotoBezig ? "Foto bewaren…" : recept.foto ? "Andere foto" : "Foto toevoegen"}
          <input class="verborgen" type="file" accept="image/*" disabled={fotoBezig} onChange={(e) => void kiesFoto(e)} />
        </label>
        {recept.foto && (
          <button class="knop breed leeg" type="button" onClick={() => void wisFoto()}>
            <Icoon naam="prul" />
            Foto weghalen
          </button>
        )}
        <button class="knop breed" type="button" onClick={() => opBewerk(recept)}>
          <Icoon naam="potlood" />
          Bewerken
        </button>
        {!vraagWis ? (
          <button class="knop breed leeg" type="button" onClick={() => zetVraagWis(true)}>
            <Icoon naam="prul" />
            Wissen
          </button>
        ) : (
          <div class="sketch card verwijder-vraag" role="alertdialog" aria-label="Recept wissen?">
            <p>
              <b>{recept.naam} wissen?</b> Je kunt het daarna nog terugzetten.
            </p>
            <div class="rij">
              <button class="knop" type="button" onClick={() => void opWis(recept)}>
                Ja, wissen
              </button>
              <button class="knop leeg" type="button" onClick={() => zetVraagWis(false)}>
                Nee
              </button>
            </div>
          </div>
        )}
      </div>
      <Foutje tekst={fout} />
    </main>
  );
}

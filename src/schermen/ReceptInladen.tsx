import { useState } from "preact/hooks";
import type { ReceptInvoer } from "../../shared/api.ts";
import { ApiFout, stuur } from "../api.ts";
import { naarJpeg } from "../foto.ts";
import { Foutje } from "../onderdelen/Foutje.tsx";
import { Icoon } from "../onderdelen/Icoon.tsx";

type Uitkomst = { recept: ReceptInvoer; bron: "receptgegevens" | "ai" };

/** Een recept inladen uit een link, een foto of geplakte tekst. Daarna kijk je het na in het formulier. */
export function ReceptInladen({
  opGevonden,
  opTerug,
  opUitgelogd,
}: {
  opGevonden: (r: ReceptInvoer) => void;
  opTerug: () => void;
  opUitgelogd: () => void;
}) {
  const [link, zetLink] = useState("");
  const [tekst, zetTekst] = useState("");
  const [bezig, zetBezig] = useState<string | null>(null);
  const [fout, zetFout] = useState<string | null>(null);

  async function doe(wat: string, werk: () => Promise<Uitkomst>) {
    if (bezig) return;
    zetBezig(wat);
    zetFout(null);
    try {
      opGevonden((await werk()).recept);
    } catch (err) {
      if (err instanceof ApiFout && err.status === 401) return opUitgelogd();
      zetFout(err instanceof ApiFout ? err.message : "Inladen lukte niet. Probeer het nog eens.");
      zetBezig(null);
    }
  }

  async function foto(e: Event) {
    const invoer = e.currentTarget as HTMLInputElement;
    const bestand = invoer.files?.[0];
    invoer.value = "";
    if (!bestand) return;
    await doe("foto", async () => {
      let jpeg: Blob;
      try {
        jpeg = await naarJpeg(bestand);
      } catch {
        throw new ApiFout(0, "Deze foto kan Panklaar niet openen. Kies een andere.");
      }
      const r = await fetch("/api/inladen/foto", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "image/jpeg" }, body: jpeg }).catch(() => {
        throw new ApiFout(0, "Geen verbinding. Probeer het nog eens.");
      });
      const data = (await r.json().catch(() => null)) as (Uitkomst & { fout?: string }) | null;
      if (!r.ok || !data?.recept) throw new ApiFout(r.status, data?.fout ?? "Inladen lukte niet.");
      return data;
    });
  }

  return (
    <main class="scherm">
      <div class="detail-kop">
        <button class="knop leeg klein" type="button" onClick={opTerug} disabled={bezig !== null}>
          <Icoon naam="terug" />
          Recepten
        </button>
      </div>
      <h1 class="groot-titel">Recept inladen</h1>
      {bezig && (
        <p class="sketch soft card met-icoon" role="status">
          <Icoon naam="klok" />
          <span>Even geduld, het recept wordt uitgelezen…</span>
        </p>
      )}
      <Foutje tekst={fout} />

      <h2 class="kopje">Link</h2>
      <section class="sketch card formulier">
        <label class="veld">
          <span>Plak een link, bijvoorbeeld van Allerhande, Picnic of een kookblog</span>
          <span class="invoer">
            <input type="url" inputMode="url" placeholder="https://…" value={link} onInput={(e) => zetLink(e.currentTarget.value)} />
          </span>
        </label>
        <button
          class="knop breed"
          type="button"
          disabled={bezig !== null || !link.trim()}
          onClick={() => void doe("link", () => stuur<Uitkomst>("/api/inladen/link", { url: link.trim() }))}
        >
          <Icoon naam="link" />
          Ophalen
        </button>
      </section>

      <h2 class="kopje">Foto</h2>
      <section class="sketch card">
        <label class={bezig ? "knop breed leeg bezig" : "knop breed leeg"}>
          <Icoon naam="camera" />
          Foto van een kookboek of schermafbeelding
          <input class="verborgen" type="file" accept="image/*" disabled={bezig !== null} onChange={(e) => void foto(e)} />
        </label>
      </section>

      <h2 class="kopje">Tekst</h2>
      <section class="sketch card formulier">
        <label class="veld">
          <span>Plak de tekst van een recept</span>
          <span class="invoer">
            <textarea rows={6} value={tekst} maxLength={20000} onInput={(e) => zetTekst(e.currentTarget.value)} />
          </span>
        </label>
        <button
          class="knop breed"
          type="button"
          disabled={bezig !== null || tekst.trim().length < 20}
          onClick={() => void doe("tekst", () => stuur<Uitkomst>("/api/inladen/tekst", { tekst }))}
        >
          <Icoon naam="check" />
          Uitlezen
        </button>
      </section>
      <p class="zacht">Je kijkt het recept daarna eerst na voordat het bewaard wordt.</p>
    </main>
  );
}

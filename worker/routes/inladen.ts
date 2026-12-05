// Onderdeel recept inladen (B4a): uit geplakte tekst, een link of een foto. Er wordt nog niets bewaard:
// de app opent het formulier met het gevonden recept, en de gebruiker kijkt het na en bewaart zelf.
import type { ReceptInvoer } from "../../shared/api.ts";
import { paginaTekst, receptUitPagina } from "../../shared/receptdata.ts";
import { leesReceptMetAi, naarInvoer } from "../ai.ts";
import { HttpError, json, readJson } from "../http.ts";
import { rem } from "../rem.ts";
import { requireUser } from "../session.ts";
import { echteSoort, leesBytes } from "./fotos.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

const MAX_PAGINA = 2_000_000;

function antwoord(recept: ReceptInvoer, bron: "receptgegevens" | "ai"): Response {
  if (!recept.naam || !recept.ingredienten.length) {
    throw new HttpError(422, "Hier kon geen recept uit gehaald worden. Probeer een andere link, foto of tekst.");
  }
  return json({ recept, bron });
}

/** Alleen gewone openbare webadressen: https, geen IP-adres, geen intern adres, geen gebruikersnaam of poort. */
export function veiligAdres(adres: string): URL | null {
  let url: URL;
  try {
    url = new URL(adres);
  } catch {
    return null;
  }
  const h = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(h)) return null;
  return url;
}

/** Haalt een pagina op: hooguit 3 keer doorverwijzen (elke keer opnieuw gecontroleerd), hooguit 2 MB, 10 seconden. */
async function haalPagina(adres: string): Promise<string> {
  let url = veiligAdres(adres);
  for (let i = 0; i < 4 && url; i++) {
    let r: Response;
    try {
      r = await fetch(url.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; Panklaar/1.0; recept inladen)", Accept: "text/html" },
      });
    } catch {
      throw new HttpError(502, "Deze pagina kon niet opgehaald worden.");
    }
    if (r.status >= 300 && r.status < 400) {
      const verder = r.headers.get("Location");
      try {
        url = verder ? veiligAdres(new URL(verder, url).toString()) : null;
      } catch {
        url = null;
      }
      continue;
    }
    if (r.status === 401 || r.status === 403 || r.status === 429) {
      throw new HttpError(502, "Deze site laat Panklaar niet binnen. Maak een schermafbeelding van het recept en laad die in als foto.");
    }
    if (!r.ok) throw new HttpError(502, `De pagina gaf een fout (${r.status}).`);
    const type = r.headers.get("Content-Type") ?? "";
    if (!/text\/html|application\/xhtml/i.test(type)) throw new HttpError(415, "Dit is geen webpagina.");
    if (!r.body) return "";
    const lezer = r.body.getReader();
    const delen: Uint8Array[] = [];
    let totaal = 0;
    for (;;) {
      const { done, value } = await lezer.read();
      if (done) break;
      totaal += value.byteLength;
      if (totaal > MAX_PAGINA) {
        await lezer.cancel();
        break;
      }
      delen.push(value);
    }
    const alles = new Uint8Array(delen.reduce((n, d) => n + d.byteLength, 0));
    let p = 0;
    for (const d of delen) {
      alles.set(d, p);
      p += d.byteLength;
    }
    return new TextDecoder().decode(alles);
  }
  throw new HttpError(400, "Dit adres kan Panklaar niet openen. Gebruik een gewone https-link naar een receptpagina.");
}

async function uitTekst(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "ai");
  const body = await readJson(ctx.request, 60_000);
  const tekst = typeof body.tekst === "string" ? body.tekst.trim() : "";
  if (tekst.length < 20 || tekst.length > 20_000) throw new HttpError(400, "Plak een recept van 20 tot 20.000 tekens.");
  const r = await leesReceptMetAi(ctx.env, auth.wie, { soort: "tekst", tekst }, "inladen-tekst");
  if (r.is_recept === false) throw new HttpError(422, "Dit lijkt geen recept.");
  return antwoord({ ...naarInvoer(r) }, "ai");
}

async function uitLink(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "ai");
  const body = await readJson(ctx.request, 4000);
  const adres = typeof body.url === "string" ? body.url.trim() : "";
  if (!veiligAdres(adres)) throw new HttpError(400, "Dit adres kan Panklaar niet openen. Gebruik een gewone https-link naar een receptpagina.");
  const html = await haalPagina(adres);
  const bron = `Bron: ${adres}`.slice(0, 300);
  // Eerst de receptgegevens die de site zelf meestuurt (gratis, geen AI).
  const gevonden = receptUitPagina(html);
  if (gevonden) {
    const uitleg = [gevonden.uitleg, bron].filter(Boolean).join("\n").slice(0, 600);
    return antwoord({ ...gevonden, niveau: "makkelijk", zichtbaar: "house", uitleg }, "receptgegevens");
  }
  const tekst = paginaTekst(html);
  if (tekst.length < 50) throw new HttpError(422, "Op deze pagina staat geen leesbaar recept.");
  const r = await leesReceptMetAi(ctx.env, auth.wie, { soort: "tekst", tekst }, "inladen-link");
  if (r.is_recept === false) throw new HttpError(422, "Op deze pagina staat geen recept.");
  const invoer = naarInvoer(r);
  return antwoord({ ...invoer, uitleg: [invoer.uitleg, bron].filter(Boolean).join("\n").slice(0, 600) }, "ai");
}

async function uitFoto(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "ai");
  if ((ctx.request.headers.get("Content-Type") ?? "").split(";")[0]?.trim().toLowerCase() !== "image/jpeg") {
    throw new HttpError(415, "Alleen een foto (JPEG).");
  }
  const bytes = await leesBytes(ctx.request, 3_000_000);
  if (echteSoort(bytes) !== "image/jpeg") throw new HttpError(415, "Dit is geen geldige foto.");
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const r = await leesReceptMetAi(ctx.env, auth.wie, { soort: "foto", jpegBase64: btoa(bin) }, "inladen-foto");
  if (r.is_recept === false) throw new HttpError(422, "Op deze foto staat geen recept.");
  return antwoord(naarInvoer(r), "ai");
}

export const inladen: Onderdeel = {
  vast: {
    "POST /api/inladen/tekst": uitTekst,
    "POST /api/inladen/link": uitLink,
    "POST /api/inladen/foto": uitFoto,
  },
};

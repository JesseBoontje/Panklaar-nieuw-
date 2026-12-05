// Onderdeel foto's (B2b): één foto per recept, in R2 (niet openbaar). Alleen wie het recept mag zien, ziet de foto.
import type { Recept } from "../../shared/api.ts";
import { randomToken } from "../crypto.ts";
import { nietGevonden } from "../diensten/toegang.ts";
import { HttpError, json } from "../http.ts";
import { rem } from "../rem.ts";
import { requireUser } from "../session.ts";
import { leesEen, naarRecept } from "./recepten.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

const MAX_BYTES = 3_000_000;
const SOORTEN: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Kijkt naar de eerste bytes: is het echt een JPEG, PNG of WEBP (en niet alleen het label)? */
export function echteSoort(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const tekst = (van: number, tot: number) => String.fromCharCode(...b.slice(van, tot));
  if (tekst(0, 4) === "RIFF" && tekst(8, 12) === "WEBP") return "image/webp";
  return null;
}

const MAX_KANT = 4096;

/** Breedte en hoogte uit de kop van het bestand, zonder het plaatje uit te pakken. Null als het niet te lezen is. */
export function afmeting(b: Uint8Array, soort: string): { w: number; h: number } | null {
  const u16be = (i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
  const u32be = (i: number) => (((b[i] ?? 0) << 24) >>> 0) + ((b[i + 1] ?? 0) << 16) + ((b[i + 2] ?? 0) << 8) + (b[i + 3] ?? 0);
  const le = (i: number, n: number) => {
    let v = 0;
    for (let k = n - 1; k >= 0; k--) v = v * 256 + (b[i + k] ?? 0);
    return v;
  };
  if (soort === "image/png") return b.length >= 24 ? { w: u32be(16), h: u32be(20) } : null;
  if (soort === "image/webp") {
    const stuk = String.fromCharCode(...b.slice(12, 16));
    if (stuk === "VP8 " && b.length >= 30) return { w: le(26, 2) & 0x3fff, h: le(28, 2) & 0x3fff };
    if (stuk === "VP8L" && b.length >= 25) {
      const b1 = b[21] ?? 0, b2 = b[22] ?? 0, b3 = b[23] ?? 0, b4 = b[24] ?? 0;
      return { w: 1 + (((b2 & 0x3f) << 8) | b1), h: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)) };
    }
    if (stuk === "VP8X" && b.length >= 30) return { w: 1 + le(24, 3), h: 1 + le(27, 3) };
    return null;
  }
  if (soort === "image/jpeg") {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const merk = b[i + 1] ?? 0;
      if (merk === 0xff) {
        i++;
        continue;
      }
      if (merk >= 0xc0 && merk <= 0xcf && merk !== 0xc4 && merk !== 0xc8 && merk !== 0xcc) return { h: u16be(i + 5), w: u16be(i + 7) };
      i += 2 + u16be(i + 2);
    }
  }
  return null;
}

/** Leest de body, maar stopt zodra hij te groot wordt (ook zonder Content-Length). */
export async function leesBytes(request: Request, max: number): Promise<Uint8Array> {
  const opgegeven = Number(request.headers.get("Content-Length") ?? "0");
  if (opgegeven > max) throw new HttpError(413, "De foto is te groot (maximaal 3 MB).");
  if (!request.body) throw new HttpError(400, "Geen foto ontvangen.");
  const lezer = request.body.getReader();
  const delen: Uint8Array[] = [];
  let totaal = 0;
  for (;;) {
    const { done, value } = await lezer.read();
    if (done) break;
    totaal += value.byteLength;
    if (totaal > max) {
      await lezer.cancel();
      throw new HttpError(413, "De foto is te groot (maximaal 3 MB).");
    }
    delen.push(value);
  }
  const uit = new Uint8Array(totaal);
  let plek = 0;
  for (const d of delen) {
    uit.set(d, plek);
    plek += d.byteLength;
  }
  return uit;
}

function bak(ctx: Ctx): R2Bucket {
  if (!ctx.env.FOTOS) throw new HttpError(503, "Foto's zijn nu niet beschikbaar.");
  return ctx.env.FOTOS;
}

async function zetFoto(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "foto");
  const recept = await leesEen(ctx, auth, ctx.id ?? "");
  const label = (ctx.request.headers.get("Content-Type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!SOORTEN[label]) throw new HttpError(415, "Alleen een foto (JPEG, PNG of WEBP).");
  const bytes = await leesBytes(ctx.request, MAX_BYTES);
  const soort = echteSoort(bytes);
  if (!soort || soort !== label) throw new HttpError(415, "Dit is geen geldige foto.");
  // Geen reuzenplaatjes: die laten de telefoon van een huisgenoot vastlopen bij het openen.
  const maat = afmeting(bytes, soort);
  if (!maat || maat.w < 1 || maat.h < 1 || maat.w > MAX_KANT || maat.h > MAX_KANT) {
    throw new HttpError(415, `Deze foto is te groot van formaat (maximaal ${MAX_KANT} pixels per kant).`);
  }
  const sleutel = `${auth.wie.huis}/${recept.id}/${randomToken(9)}.${SOORTEN[soort]}`;
  await bak(ctx).put(sleutel, bytes, { httpMetadata: { contentType: soort } });
  // Alleen als er intussen niemand anders een foto zette (anders blijven er losse foto's achter).
  const uit = await ctx.env.DB.prepare(
    "UPDATE recipes SET photo_key = ?, updated_at = ?, updated_by = ? WHERE id = ? AND household_id = ? AND photo_key IS ?",
  )
    .bind(sleutel, Date.now(), auth.wie.id, recept.id, auth.wie.huis, recept.photo_key)
    .run();
  if (!uit.meta.changes) {
    await bak(ctx).delete(sleutel);
    throw new HttpError(409, "Er werd net tegelijk een andere foto bewaard. Probeer het nog eens.");
  }
  // De oude foto weg, zodat er geen losse foto's achterblijven.
  if (recept.photo_key && recept.photo_key !== sleutel) await bak(ctx).delete(recept.photo_key);
  return json({ recept: naarRecept(await leesEen(ctx, auth, recept.id), auth) satisfies Recept });
}

async function wisFoto(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "foto");
  const recept = await leesEen(ctx, auth, ctx.id ?? "");
  const uit = await ctx.env.DB.prepare(
    "UPDATE recipes SET photo_key = NULL, updated_at = ?, updated_by = ? WHERE id = ? AND household_id = ? AND photo_key IS ?",
  )
    .bind(Date.now(), auth.wie.id, recept.id, auth.wie.huis, recept.photo_key)
    .run();
  if (uit.meta.changes && recept.photo_key) await bak(ctx).delete(recept.photo_key);
  return json({ recept: naarRecept(await leesEen(ctx, auth, recept.id), auth) });
}

async function toonFoto(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  const recept = await leesEen(ctx, auth, ctx.id ?? "");
  if (!recept.photo_key) throw nietGevonden();
  const object = await bak(ctx).get(recept.photo_key);
  if (!object) throw nietGevonden();
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg",
      // Privé: alleen in de eigen browser bewaren. De ?v= in het adres verandert bij een nieuwe foto.
      "Cache-Control": "private, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    },
  });
}

const PAD = /^\/api\/recepten\/([A-Za-z0-9_-]{1,64})\/foto$/;

export const fotos: Onderdeel = {
  vast: {},
  metId: [
    ["PUT", PAD, zetFoto],
    ["DELETE", PAD, wisFoto],
    ["GET", PAD, toonFoto],
  ],
};

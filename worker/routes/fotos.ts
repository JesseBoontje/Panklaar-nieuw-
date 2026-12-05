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

/** Leest de body, maar stopt zodra hij te groot wordt (ook zonder Content-Length). */
async function leesBytes(request: Request, max: number): Promise<Uint8Array> {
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
  const sleutel = `${auth.wie.huis}/${recept.id}/${randomToken(9)}.${SOORTEN[soort]}`;
  await bak(ctx).put(sleutel, bytes, { httpMetadata: { contentType: soort } });
  await ctx.env.DB.prepare("UPDATE recipes SET photo_key = ?, updated_at = ?, updated_by = ? WHERE id = ? AND household_id = ?")
    .bind(sleutel, Date.now(), auth.wie.id, recept.id, auth.wie.huis)
    .run();
  // De oude foto weg, zodat er geen losse foto's achterblijven.
  if (recept.photo_key && recept.photo_key !== sleutel) await bak(ctx).delete(recept.photo_key);
  return json({ recept: naarRecept(await leesEen(ctx, auth, recept.id), auth) satisfies Recept });
}

async function wisFoto(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "foto");
  const recept = await leesEen(ctx, auth, ctx.id ?? "");
  await ctx.env.DB.prepare("UPDATE recipes SET photo_key = NULL, updated_at = ?, updated_by = ? WHERE id = ? AND household_id = ?")
    .bind(Date.now(), auth.wie.id, recept.id, auth.wie.huis)
    .run();
  if (recept.photo_key) await bak(ctx).delete(recept.photo_key);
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

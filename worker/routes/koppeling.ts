// Onderdeel koppeling (B7): de app-kant van de Claude-koppeling. Het scherm "Toestaan" en "Gekoppelde apps" in Jij.
import type { Koppeling, KoppelVerzoek } from "../../shared/api.ts";
import { HttpError, json, readJson } from "../http.ts";
import { beslisVerzoek, bekijkVerzoek, isPanklaarAdres, leesKoppelingen, ontkoppel } from "../koppeling/oauth.ts";
import { rem } from "../rem.ts";
import { requireUser } from "../session.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

function eisAdres(url: URL): string {
  if (!isPanklaarAdres(url.origin)) throw new HttpError(404, "De koppeling met Claude staat hier niet aan.");
  return url.origin;
}

/** POST /api/koppeling/verzoek: wat wil welke app? */
async function verzoek(ctx: Ctx): Promise<Response> {
  await requireUser(ctx.env, ctx.request);
  const body = await readJson(ctx.request, 1000);
  const uit: KoppelVerzoek = await bekijkVerzoek(ctx.env, body.verzoek);
  return json(uit);
}

/** POST /api/koppeling/besluit: toestaan of weigeren; de app stuurt de gebruiker daarna terug naar Claude. */
async function besluit(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const body = await readJson(ctx.request, 1000);
  if (typeof body.toestaan !== "boolean") throw new HttpError(400, "Kies toestaan of weigeren.");
  const terug = await beslisVerzoek(ctx.env, auth.wie, eisAdres(ctx.url), body.verzoek, body.toestaan);
  return json({ terug });
}

/** GET /api/koppelingen: de gekoppelde apps van deze gebruiker. */
async function lijst(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  const koppelingen: Koppeling[] = isPanklaarAdres(ctx.url.origin) ? await leesKoppelingen(ctx.env, auth.wie) : [];
  return json({ koppelingen });
}

/** POST /api/koppelingen/ontkoppel: meteen; Claude kan daarna niets meer. */
async function losmaken(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const body = await readJson(ctx.request, 1000);
  await ontkoppel(ctx.env, auth.wie, eisAdres(ctx.url), body.id);
  return json({ ok: true });
}

export const koppeling: Onderdeel = {
  vast: {
    "POST /api/koppeling/verzoek": verzoek,
    "POST /api/koppeling/besluit": besluit,
    "GET /api/koppelingen": lijst,
    "POST /api/koppelingen/ontkoppel": losmaken,
  },
};

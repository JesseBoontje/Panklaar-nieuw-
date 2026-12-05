// Onderdeel timers en meldingen (B3b).
import { HttpError, json, readJson } from "../http.ts";
import { toegestaanEindpunt, vapid, vanB64url } from "../push.ts";
import { rem } from "../rem.ts";
import { requireUser } from "../session.ts";
import { cleanName, isObject } from "../validate.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

const MAX_ABONNEMENTEN = 10;
const MAX_TIMERS = 20;

async function sleutel(ctx: Ctx): Promise<Response> {
  await requireUser(ctx.env, ctx.request);
  return json({ sleutel: (await vapid(ctx.env)).publiek });
}

function b64(v: unknown, lengte: number): string | null {
  if (typeof v !== "string" || v.length > 200 || !/^[A-Za-z0-9_-]+$/.test(v)) return null;
  try {
    return vanB64url(v).length === lengte ? v : null;
  } catch {
    return null;
  }
}

async function abonneer(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "push");
  const body = await readJson(ctx.request, 4000);
  const endpoint = typeof body.endpoint === "string" && body.endpoint.length <= 1000 ? body.endpoint : "";
  if (!toegestaanEindpunt(endpoint)) throw new HttpError(400, "Dit apparaat kan geen meldingen krijgen.");
  const sleutels = isObject(body.keys) ? body.keys : {};
  const p256dh = b64(sleutels.p256dh, 65);
  const authGeheim = b64(sleutels.auth, 16);
  if (!p256dh || !authGeheim) throw new HttpError(400, "Dit apparaat kan geen meldingen krijgen.");
  const telling = await ctx.env.DB.prepare("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?").bind(auth.wie.id).first<{ n: number }>();
  if ((telling?.n ?? 0) >= MAX_ABONNEMENTEN) {
    await ctx.env.DB.prepare(
      "DELETE FROM push_subscriptions WHERE endpoint = (SELECT endpoint FROM push_subscriptions WHERE user_id = ? ORDER BY created_at LIMIT 1)",
    )
      .bind(auth.wie.id)
      .run();
  }
  // Een eindpunt hoort bij één gebruiker: logt iemand anders in op hetzelfde apparaat, dan gaat het naar die.
  await ctx.env.DB.prepare(
    `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
  )
    .bind(endpoint, auth.wie.id, p256dh, authGeheim, Date.now())
    .run();
  return json({ aan: true });
}

async function zetTimer(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "timer");
  const body = await readJson(ctx.request, 2000);
  const id = typeof body.id === "string" && /^t_[A-Za-z0-9_]{4,60}$/.test(body.id) ? body.id : null;
  const label = cleanName(body.label, 40);
  const minuten = typeof body.minuten === "number" && body.minuten > 0 && body.minuten <= 600 ? body.minuten : null;
  if (!id || !label || !minuten) throw new HttpError(400, "Deze timer klopt niet.");
  const lopend = await ctx.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM timers WHERE user_id = ? AND stopped_at IS NULL AND sent_at IS NULL AND end_at > ?",
  )
    .bind(auth.wie.id, Date.now())
    .first<{ n: number }>();
  if ((lopend?.n ?? 0) >= MAX_TIMERS) throw new HttpError(409, `Er lopen al ${MAX_TIMERS} timers.`);
  const nu = Date.now();
  const eind = nu + Math.round(minuten * 60_000);
  const uit = await ctx.env.DB.prepare(
    "INSERT OR IGNORE INTO timers (id, user_id, household_id, label, end_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(id, auth.wie.id, auth.wie.huis, label, eind, nu)
    .run();
  if (!uit.meta.changes) throw new HttpError(409, "Deze timer bestaat al.");
  await ctx.env.WEKKER?.get(ctx.env.WEKKER.idFromName(id)).zet(id, eind);
  return json({ id, eind }, 201);
}

async function stopTimer(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "timer");
  const id = ctx.id ?? "";
  const uit = await ctx.env.DB.prepare("UPDATE timers SET stopped_at = ? WHERE id = ? AND user_id = ? AND stopped_at IS NULL")
    .bind(Date.now(), id, auth.wie.id)
    .run();
  if (uit.meta.changes) await ctx.env.WEKKER?.get(ctx.env.WEKKER.idFromName(id)).stop();
  return json({ gestopt: id });
}

export const timers: Onderdeel = {
  vast: {
    "GET /api/push/sleutel": sleutel,
    "POST /api/push/abonnement": abonneer,
    "POST /api/timers": zetTimer,
  },
  metId: [["DELETE", /^\/api\/timers\/(t_[A-Za-z0-9_]{4,60})$/, stopTimer]],
};

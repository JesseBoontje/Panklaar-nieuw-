// Onderdeel gezin (B4b): wie eet er mee, met situaties en allergieen. Alleen het eigen huis ziet ze;
// ze gaan nooit naar Frits of naar een ander huis.
import { ALLERGENEN, type Gezinslid, SITUATIES } from "../../shared/gezin.ts";
import { randomToken } from "../crypto.ts";
import { nietGevonden } from "../diensten/toegang.ts";
import { HttpError, json, readJson } from "../http.ts";
import { rem } from "../rem.ts";
import { type Auth, requireUser } from "../session.ts";
import { cleanName } from "../validate.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

const MAX_LEDEN = 20;

interface Rij {
  id: string;
  name: string;
  stages: string;
  allergies: string;
  allergy_text: string;
  eats: number;
  note: string;
}

function lijst(v: string): string[] {
  try {
    const x: unknown = JSON.parse(v);
    return Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : [];
  } catch {
    return [];
  }
}

function naarLid(r: Rij): Gezinslid {
  return {
    id: r.id,
    naam: r.name,
    situaties: lijst(r.stages),
    allergenen: lijst(r.allergies),
    eigenAllergie: r.allergy_text,
    eetMee: r.eats === 1,
    notitie: r.note,
  };
}

function korteTekst(v: unknown, max: number): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new HttpError(400, "Alleen tekst.");
  const t = v.normalize("NFC").replace(/\s+/g, " ").trim();
  if (t.length > max) throw new HttpError(400, `Maximaal ${max} tekens.`);
  return t;
}

/** Controleert alles wat binnenkomt; alleen bekende situaties en allergenen. */
function leesLid(body: Record<string, unknown>): Omit<Gezinslid, "id"> {
  const naam = cleanName(body.naam, 40);
  if (!naam) throw new HttpError(400, "Geef een naam (maximaal 40 tekens).");
  const bekend = (v: unknown, toegestaan: readonly { id: string }[], wat: string) => {
    if (!Array.isArray(v)) throw new HttpError(400, `${wat} ontbreken.`);
    const ids = new Set(toegestaan.map((x) => x.id));
    const uit = [...new Set(v)].filter((x): x is string => typeof x === "string");
    if (uit.length !== v.length || uit.some((x) => !ids.has(x))) throw new HttpError(400, `${wat}: onbekende keuze.`);
    return uit;
  };
  return {
    naam,
    situaties: bekend(body.situaties, SITUATIES, "Situaties").filter((x) => x !== "none"),
    allergenen: bekend(body.allergenen, ALLERGENEN, "Allergenen"),
    eigenAllergie: korteTekst(body.eigenAllergie, 200),
    eetMee: body.eetMee !== false,
    notitie: korteTekst(body.notitie, 120),
  };
}

async function alle(ctx: Ctx, auth: Auth): Promise<Gezinslid[]> {
  const { results } = await ctx.env.DB.prepare(
    "SELECT id, name, stages, allergies, allergy_text, eats, note FROM members WHERE household_id = ? AND deleted_at IS NULL ORDER BY created_at",
  )
    .bind(auth.wie.huis)
    .all<Rij>();
  return results.map(naarLid);
}

async function lijstLeden(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  return json({ leden: await alle(ctx, auth) });
}

async function maak(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const l = leesLid(await readJson(ctx.request, 4000));
  const telling = await ctx.env.DB.prepare("SELECT COUNT(*) AS n FROM members WHERE household_id = ? AND deleted_at IS NULL")
    .bind(auth.wie.huis)
    .first<{ n: number }>();
  if ((telling?.n ?? 0) >= MAX_LEDEN) throw new HttpError(409, `Maximaal ${MAX_LEDEN} gezinsleden.`);
  const nu = Date.now();
  await ctx.env.DB.prepare(
    "INSERT INTO members (id, household_id, name, stages, allergies, allergy_text, eats, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(`m_${randomToken(9)}`, auth.wie.huis, l.naam, JSON.stringify(l.situaties), JSON.stringify(l.allergenen), l.eigenAllergie, l.eetMee ? 1 : 0, l.notitie, nu, nu)
    .run();
  return json({ leden: await alle(ctx, auth) }, 201);
}

async function bewerk(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const l = leesLid(await readJson(ctx.request, 4000));
  const uit = await ctx.env.DB.prepare(
    `UPDATE members SET name = ?, stages = ?, allergies = ?, allergy_text = ?, eats = ?, note = ?, updated_at = ?
     WHERE id = ? AND household_id = ? AND deleted_at IS NULL`,
  )
    .bind(l.naam, JSON.stringify(l.situaties), JSON.stringify(l.allergenen), l.eigenAllergie, l.eetMee ? 1 : 0, l.notitie, Date.now(), ctx.id ?? "", auth.wie.huis)
    .run();
  if (!uit.meta.changes) throw nietGevonden();
  return json({ leden: await alle(ctx, auth) });
}

async function wis(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  // Weghalen wist ook de gevoelige gegevens (situaties, allergieën), niet alleen een vinkje.
  const uit = await ctx.env.DB.prepare(
    "UPDATE members SET deleted_at = ?, name = '', stages = '[]', allergies = '[]', allergy_text = '', note = '' WHERE id = ? AND household_id = ? AND deleted_at IS NULL",
  )
    .bind(Date.now(), ctx.id ?? "", auth.wie.huis)
    .run();
  if (!uit.meta.changes) throw nietGevonden();
  return json({ leden: await alle(ctx, auth) });
}

const PAD = /^\/api\/gezin\/(m_[A-Za-z0-9_-]{4,40})$/;

export const gezin: Onderdeel = {
  vast: {
    "GET /api/gezin": lijstLeden,
    "POST /api/gezin": maak,
  },
  metId: [
    ["PUT", PAD, bewerk],
    ["DELETE", PAD, wis],
  ],
};

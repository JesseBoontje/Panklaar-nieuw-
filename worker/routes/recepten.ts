// Onderdeel recepten (B2): lijst, bekijken, maken, bewerken, wissen en Terug.
// Wie wat ziet, staat in diensten/toegang.ts (zichtbaarRecept).
import {
  NIVEAUS,
  type Niveau,
  type Recept,
  type ReceptInvoer,
  type ReceptKaart,
  SOORTEN,
  type Soort,
  type Zichtbaar,
} from "../../shared/api.ts";
import { randomToken } from "../crypto.ts";
import { nietGevonden, zichtbaarRecept } from "../diensten/toegang.ts";
import { HttpError, json, readJson } from "../http.ts";
import { rem } from "../rem.ts";
import { type Auth, requireUser } from "../session.ts";
import { cleanName } from "../validate.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

const MAX_RECEPTEN = 2000;
const MAX_REGELS_ING = 60;
const MAX_REGELS_STAP = 40;

interface Rij {
  id: string;
  owner_id: string;
  maker: string;
  visibility: Zichtbaar;
  name: string;
  kind: Soort;
  minutes: number | null;
  servings: number;
  level: Niveau;
  note: string | null;
  ingredients: string;
  steps: string;
  revision: number;
  updated_at: number;
  photo_key: string | null;
}

function lijst(json: string): string[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function naarRecept(r: Rij, auth: Auth): Recept {
  return {
    id: r.id,
    naam: r.name,
    soort: r.kind,
    minuten: r.minutes,
    porties: r.servings,
    niveau: r.level,
    uitleg: r.note ?? "",
    ingredienten: lijst(r.ingredients),
    stappen: lijst(r.steps),
    zichtbaar: r.visibility,
    revisie: r.revision,
    magBewerken: true, // wie een recept ziet, mag het bewerken (huis: iedereen in huis; privé: alleen de maker)
    benMaker: r.owner_id === auth.wie.id,
    maker: r.maker,
    bijgewerkt: r.updated_at,
    foto: fotoVersie(r.photo_key),
  };
}

/** Het laatste stukje van de fotosleutel is uniek per upload: handig om de cache te verversen. */
export function fotoVersie(sleutel: string | null): string | null {
  return sleutel ? (sleutel.split("/").pop() ?? null) : null;
}

/** Eén regel tekst uit een lijst: netjes, zonder stuurtekens, met een maximum. */
function regels(v: unknown, max: number, maxLengte: number, wat: string): string[] {
  if (!Array.isArray(v)) throw new HttpError(400, `${wat} ontbreken.`);
  const uit: string[] = [];
  for (const x of v) {
    if (typeof x !== "string") throw new HttpError(400, `${wat}: alleen tekst.`);
    if (!x.trim()) continue;
    const schoon = cleanName(x, maxLengte);
    if (!schoon) throw new HttpError(400, `${wat}: een regel is te lang (maximaal ${maxLengte} tekens).`);
    uit.push(schoon);
  }
  if (uit.length > max) throw new HttpError(400, `${wat}: maximaal ${max} regels.`);
  return uit;
}

function heelGetal(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

/** Controleert alles wat binnenkomt; vertrouwt niet op de app. */
export function leesInvoer(body: Record<string, unknown>): ReceptInvoer {
  const naam = cleanName(body.naam, 80);
  if (!naam) throw new HttpError(400, "Geef het recept een naam (maximaal 80 tekens).");
  const soort = SOORTEN.find((s) => s === body.soort);
  if (!soort) throw new HttpError(400, "Kies een soort recept.");
  const niveau = NIVEAUS.find((n) => n === body.niveau) ?? "makkelijk";
  const minuten = body.minuten == null ? null : heelGetal(body.minuten, 1, 1440);
  if (body.minuten != null && minuten === null) throw new HttpError(400, "Minuten: een heel getal van 1 tot 1440.");
  const porties = heelGetal(body.porties, 1, 24);
  if (porties === null) throw new HttpError(400, "Porties: een heel getal van 1 tot 24.");
  if (body.uitleg != null && typeof body.uitleg !== "string") throw new HttpError(400, "Uitleg: alleen tekst.");
  // Stuurtekens weg (behalve een nieuwe regel), en knippen op hele tekens zodat een emoji niet half blijft.
  const uitleg =
    typeof body.uitleg === "string"
      ? Array.from(body.uitleg.normalize("NFC").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, "").trim())
          .slice(0, 600)
          .join("")
      : "";
  const zichtbaar: Zichtbaar = body.zichtbaar === "private" ? "private" : "house";
  return {
    naam,
    soort,
    niveau,
    minuten,
    porties,
    uitleg,
    ingredienten: regels(body.ingredienten, MAX_REGELS_ING, 160, "Ingrediënten"),
    stappen: regels(body.stappen, MAX_REGELS_STAP, 600, "Stappen"),
    zichtbaar,
  };
}

const KOLOMMEN = `r.id, r.owner_id, u.name AS maker, r.visibility, r.name, r.kind, r.minutes, r.servings, r.level, r.note,
  r.ingredients, r.steps, r.revision, r.updated_at, r.photo_key`;

export async function leesEen(ctx: Ctx, auth: Auth, id: string): Promise<Rij> {
  const v = zichtbaarRecept(auth.wie, "r");
  const rij = await ctx.env.DB.prepare(
    `SELECT ${KOLOMMEN} FROM recipes r JOIN users u ON u.id = r.owner_id WHERE r.id = ? AND ${v.sql}`,
  )
    .bind(id, ...v.params)
    .first<Rij>();
  if (!rij) throw nietGevonden();
  return rij;
}

async function lijstRecepten(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  const v = zichtbaarRecept(auth.wie, "r");
  const { results } = await ctx.env.DB.prepare(
    `SELECT r.id, r.name, r.kind, r.minutes, r.servings, r.visibility, r.updated_at, r.photo_key FROM recipes r
     WHERE ${v.sql} ORDER BY r.name COLLATE NOCASE`,
  )
    .bind(...v.params)
    .all<{ id: string; name: string; kind: Soort; minutes: number | null; servings: number; visibility: Zichtbaar; updated_at: number; photo_key: string | null }>();
  const recepten: ReceptKaart[] = results.map((r) => ({
    id: r.id,
    naam: r.name,
    soort: r.kind,
    minuten: r.minutes,
    porties: r.servings,
    zichtbaar: r.visibility,
    bijgewerkt: r.updated_at,
    foto: fotoVersie(r.photo_key),
  }));
  return json({ recepten });
}

async function bekijk(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  return json({ recept: naarRecept(await leesEen(ctx, auth, ctx.id ?? ""), auth) });
}

async function maak(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const r = leesInvoer(await readJson(ctx.request, 60_000));
  const telling = await ctx.env.DB.prepare("SELECT COUNT(*) AS n FROM recipes WHERE household_id = ? AND deleted_at IS NULL")
    .bind(auth.wie.huis)
    .first<{ n: number }>();
  if ((telling?.n ?? 0) >= MAX_RECEPTEN) throw new HttpError(409, `Het kookboek is vol (${MAX_RECEPTEN} recepten).`);
  const id = `r_${randomToken(12)}`;
  const nu = Date.now();
  await ctx.env.DB.prepare(
    `INSERT INTO recipes (id, household_id, owner_id, visibility, name, kind, minutes, servings, level, note, ingredients, steps,
       created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, auth.wie.huis, auth.wie.id, r.zichtbaar, r.naam, r.soort, r.minuten, r.porties, r.niveau, r.uitleg || null,
      JSON.stringify(r.ingredienten), JSON.stringify(r.stappen), nu, nu, auth.wie.id)
    .run();
  return json({ recept: naarRecept(await leesEen(ctx, auth, id), auth) }, 201);
}

async function bewerk(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const body = await readJson(ctx.request, 60_000);
  const r = leesInvoer(body);
  const revisie = heelGetal(body.revisie, 1, 1_000_000_000);
  if (revisie === null) throw new HttpError(400, "Revisie ontbreekt.");
  const oud = await leesEen(ctx, auth, ctx.id ?? "");
  // Alleen de maker kiest privé of huis; anderen houden wat er stond.
  const zichtbaar = oud.owner_id === auth.wie.id ? r.zichtbaar : oud.visibility;
  const v = zichtbaarRecept(auth.wie, "recipes");
  const uit = await ctx.env.DB.prepare(
    `UPDATE recipes SET visibility = ?, name = ?, kind = ?, minutes = ?, servings = ?, level = ?, note = ?, ingredients = ?,
       steps = ?, revision = revision + 1, updated_at = ?, updated_by = ?
     WHERE id = ? AND revision = ? AND ${v.sql}`,
  )
    .bind(zichtbaar, r.naam, r.soort, r.minuten, r.porties, r.niveau, r.uitleg || null, JSON.stringify(r.ingredienten),
      JSON.stringify(r.stappen), Date.now(), auth.wie.id, oud.id, revisie, ...v.params)
    .run();
  if (!uit.meta.changes) throw new HttpError(409, "Iemand anders heeft dit recept net aangepast. Open het opnieuw en probeer het nog eens.");
  return json({ recept: naarRecept(await leesEen(ctx, auth, oud.id), auth) });
}

async function wis(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const oud = await leesEen(ctx, auth, ctx.id ?? "");
  await ctx.env.DB.prepare("UPDATE recipes SET deleted_at = ?, updated_by = ? WHERE id = ? AND household_id = ?")
    .bind(Date.now(), auth.wie.id, oud.id, auth.wie.huis)
    .run();
  return json({ gewist: oud.id });
}

/** Terug na wissen: alleen een gewist recept dat je anders ook had mogen zien. */
async function terug(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const uit = await ctx.env.DB.prepare(
    `UPDATE recipes SET deleted_at = NULL, updated_at = ?, updated_by = ?
     WHERE id = ? AND household_id = ? AND deleted_at IS NOT NULL AND (visibility = 'house' OR owner_id = ?)`,
  )
    .bind(Date.now(), auth.wie.id, ctx.id ?? "", auth.wie.huis, auth.wie.id)
    .run();
  if (!uit.meta.changes) throw nietGevonden();
  return json({ recept: naarRecept(await leesEen(ctx, auth, ctx.id ?? ""), auth) });
}

const ID = "([A-Za-z0-9_-]{1,64})";

export const recepten: Onderdeel = {
  vast: {
    "GET /api/recepten": lijstRecepten,
    "POST /api/recepten": maak,
  },
  metId: [
    ["GET", new RegExp(`^/api/recepten/${ID}$`), bekijk],
    ["PUT", new RegExp(`^/api/recepten/${ID}$`), bewerk],
    ["DELETE", new RegExp(`^/api/recepten/${ID}$`), wis],
    ["POST", new RegExp(`^/api/recepten/${ID}/terug$`), terug],
  ],
};


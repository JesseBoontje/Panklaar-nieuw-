// Onderdeel plannen (B4c): weekplanner, voorraad en boodschappenlijst. Alles van het hele huis.
import { type Boodschap, telOp } from "../../shared/boodschappen.ts";
import { normName, parseIng, scaleIng } from "../../shared/ingredient.ts";
import { randomToken } from "../crypto.ts";
import { nietGevonden, zichtbaarRecept } from "../diensten/toegang.ts";
import { HttpError, json, readJson } from "../http.ts";
import { rem } from "../rem.ts";
import { type Auth, requireUser } from "../session.ts";
import { cleanName } from "../validate.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

const MAX_BOODSCHAPPEN = 300;
const MAX_VOORRAAD = 300;

export interface PlanDag {
  dag: string;
  recept: string;
  receptNaam: string;
  kok: string | null;
  kokNaam: string | null;
  porties: number;
}
export interface BoodschapRij {
  id: string;
  tekst: string;
  gerecht: string;
  gedaan: boolean;
}
export interface VoorraadRij {
  id: string;
  naam: string;
}

function geldigeDag(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

function plusDagen(dag: string, n: number): string {
  const d = new Date(`${dag}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ---- week ----

async function weekVan(ctx: Ctx, auth: Auth, van: string): Promise<PlanDag[]> {
  const v = zichtbaarRecept(auth.wie, "r");
  const { results } = await ctx.env.DB.prepare(
    `SELECT p.day, p.recipe_id, r.name AS recept_naam, p.cook_id, u.name AS kok_naam, p.servings
     FROM plan p JOIN recipes r ON r.id = p.recipe_id LEFT JOIN users u ON u.id = p.cook_id AND u.removed_at IS NULL
     WHERE p.household_id = ? AND p.day >= ? AND p.day <= ? AND ${v.sql} ORDER BY p.day`,
  )
    .bind(auth.wie.huis, van, plusDagen(van, 6), ...v.params)
    .all<{ day: string; recipe_id: string; recept_naam: string; cook_id: string | null; kok_naam: string | null; servings: number }>();
  return results.map((r) => ({
    dag: r.day,
    recept: r.recipe_id,
    receptNaam: r.recept_naam,
    kok: r.kok_naam ? r.cook_id : null,
    kokNaam: r.kok_naam,
    porties: r.servings,
  }));
}

/** Staat er op deze dag een privé recept van een huisgenoot, dan niet stilletjes overschrijven of wissen. */
async function eisZichtbareDag(ctx: Ctx, auth: Auth, dag: string): Promise<void> {
  const v = zichtbaarRecept(auth.wie, "r");
  const rij = await ctx.env.DB.prepare(
    `SELECT EXISTS (SELECT 1 FROM recipes r WHERE r.id = p.recipe_id AND ${v.sql}) AS zichtbaar FROM plan p WHERE p.household_id = ? AND p.day = ?`,
  )
    .bind(...v.params, auth.wie.huis, dag)
    .first<{ zichtbaar: number }>();
  if (rij && rij.zichtbaar !== 1) throw new HttpError(409, "Op deze dag staat al iets van een huisgenoot.");
}

async function week(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  const van = geldigeDag(ctx.url.searchParams.get("van"));
  if (!van) throw new HttpError(400, "Geef een begindag (JJJJ-MM-DD).");
  return json({ week: await weekVan(ctx, auth, van) });
}

async function zetDag(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const dag = geldigeDag(ctx.id);
  if (!dag) throw new HttpError(400, "Onbekende dag.");
  const body = await readJson(ctx.request, 2000);
  const recept = typeof body.recept === "string" ? body.recept : "";
  const porties = typeof body.porties === "number" && Number.isInteger(body.porties) && body.porties >= 1 && body.porties <= 24 ? body.porties : null;
  if (!porties) throw new HttpError(400, "Porties: een heel getal van 1 tot 24.");
  const v = zichtbaarRecept(auth.wie, "r");
  const r = await ctx.env.DB.prepare(`SELECT r.id FROM recipes r WHERE r.id = ? AND ${v.sql}`).bind(recept, ...v.params).first();
  if (!r) throw nietGevonden();
  await eisZichtbareDag(ctx, auth, dag);
  let kok: string | null = null;
  if (body.kok != null) {
    const k = await ctx.env.DB.prepare("SELECT id FROM users WHERE id = ? AND household_id = ? AND removed_at IS NULL")
      .bind(String(body.kok), auth.wie.huis)
      .first<{ id: string }>();
    if (!k) throw new HttpError(400, "Die kok woont niet in dit huis.");
    kok = k.id;
  }
  await ctx.env.DB.prepare(
    `INSERT INTO plan (household_id, day, recipe_id, cook_id, servings, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(household_id, day) DO UPDATE SET recipe_id = excluded.recipe_id, cook_id = excluded.cook_id, servings = excluded.servings,
       updated_at = excluded.updated_at,
       sent_at = CASE WHEN plan.recipe_id = excluded.recipe_id AND plan.servings = excluded.servings THEN plan.sent_at ELSE NULL END`,
  )
    .bind(auth.wie.huis, dag, recept, kok, porties, Date.now())
    .run();
  return json({ ok: true });
}

async function wisDag(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const dag = geldigeDag(ctx.id);
  if (!dag) throw new HttpError(400, "Onbekende dag.");
  await eisZichtbareDag(ctx, auth, dag);
  await ctx.env.DB.prepare("DELETE FROM plan WHERE household_id = ? AND day = ?").bind(auth.wie.huis, dag).run();
  return json({ ok: true });
}

// ---- voorraad ----

async function voorraadVan(ctx: Ctx, auth: Auth): Promise<VoorraadRij[]> {
  const { results } = await ctx.env.DB.prepare("SELECT id, name FROM pantry WHERE household_id = ? ORDER BY name COLLATE NOCASE")
    .bind(auth.wie.huis)
    .all<{ id: string; name: string }>();
  return results.map((r) => ({ id: r.id, naam: r.name }));
}

async function voorraad(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  return json({ voorraad: await voorraadVan(ctx, auth) });
}

async function voorraadErbij(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const naam = cleanName((await readJson(ctx.request, 1000)).naam, 60);
  if (!naam) throw new HttpError(400, "Geef een naam (maximaal 60 tekens).");
  const huidig = await voorraadVan(ctx, auth);
  if (huidig.length >= MAX_VOORRAAD) throw new HttpError(409, "De voorraad is vol.");
  if (!huidig.some((v) => normName(v.naam) === normName(naam))) {
    await ctx.env.DB.prepare("INSERT INTO pantry (id, household_id, name, created_at) VALUES (?, ?, ?, ?)")
      .bind(`v_${randomToken(9)}`, auth.wie.huis, naam, Date.now())
      .run();
  }
  return json({ voorraad: await voorraadVan(ctx, auth) }, 201);
}

async function voorraadWeg(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  await ctx.env.DB.prepare("DELETE FROM pantry WHERE id = ? AND household_id = ?").bind(ctx.id ?? "", auth.wie.huis).run();
  return json({ voorraad: await voorraadVan(ctx, auth) });
}

// ---- boodschappen ----

async function lijstVan(ctx: Ctx, auth: Auth): Promise<BoodschapRij[]> {
  const { results } = await ctx.env.DB.prepare(
    "SELECT id, text, dish, done_at FROM shopping WHERE household_id = ? ORDER BY done_at IS NOT NULL, created_at",
  )
    .bind(auth.wie.huis)
    .all<{ id: string; text: string; dish: string; done_at: number | null }>();
  return results.map((r) => ({ id: r.id, tekst: r.text, gerecht: r.dish, gedaan: r.done_at !== null }));
}

/** Staat dit ingrediënt (op naam) in de voorraad? "200 g risottorijst" en voorraad "risottorijst" → ja. */
export function inVoorraad(regel: string, voorraadNamen: readonly string[]): boolean {
  const naam = normName(parseIng(regel).name.replace(/\(.*?\)/g, " "));
  return voorraadNamen.some((v) => {
    const n = normName(v);
    return n.length >= 2 && (naam === n || naam.startsWith(`${n} `) || naam.endsWith(` ${n}`));
  });
}

/** Telt regels op bij de open boodschappen (zelfde ingrediënt → hoeveelheden bij elkaar) en bewaart het verschil. */
async function voegToe(ctx: Ctx, auth: Auth, regels: string[], gerecht: string): Promise<number> {
  const open = (await lijstVan(ctx, auth)).filter((b) => !b.gedaan);
  if (open.length + regels.length > MAX_BOODSCHAPPEN) throw new HttpError(409, "De boodschappenlijst is vol.");
  const voor: Boodschap[] = open.map((b) => ({ tekst: b.tekst, gerecht: b.gerecht, gedaan: false }));
  const na = telOp(voor, regels, gerecht);
  const nu = Date.now();
  const stappen: D1PreparedStatement[] = [];
  na.forEach((b, i) => {
    const oud = open[i];
    if (oud) {
      if (oud.tekst !== b.tekst || oud.gerecht !== b.gerecht) {
        stappen.push(ctx.env.DB.prepare("UPDATE shopping SET text = ?, dish = ? WHERE id = ? AND household_id = ?").bind(b.tekst, b.gerecht, oud.id, auth.wie.huis));
      }
    } else {
      stappen.push(
        ctx.env.DB.prepare("INSERT INTO shopping (id, household_id, text, dish, created_at) VALUES (?, ?, ?, ?, ?)").bind(
          `b_${randomToken(9)}`,
          auth.wie.huis,
          b.tekst.slice(0, 160),
          b.gerecht.slice(0, 80),
          nu + i,
        ),
      );
    }
  });
  if (stappen.length) await ctx.env.DB.batch(stappen);
  return stappen.length;
}

async function boodschappen(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  return json({ lijst: await lijstVan(ctx, auth) });
}

async function boodschapErbij(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const body = await readJson(ctx.request, 20_000);
  if (!Array.isArray(body.regels) || body.regels.length > 60) throw new HttpError(400, "Geef 1 tot 60 regels.");
  const regels = body.regels.map((r) => cleanName(r, 160)).filter((r): r is string => !!r);
  if (!regels.length) throw new HttpError(400, "Geef 1 tot 60 regels.");
  const gerecht = body.gerecht == null ? "" : cleanName(body.gerecht, 80) ?? "";
  await voegToe(ctx, auth, regels, gerecht);
  return json({ lijst: await lijstVan(ctx, auth) }, 201);
}

/** Alle geplande gerechten van een week naar de boodschappen, omgerekend naar de porties, zonder wat in de voorraad staat. */
async function weekNaarBoodschappen(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const body = await readJson(ctx.request, 500);
  const van = geldigeDag(body.van);
  if (!van) throw new HttpError(400, "Geef een begindag (JJJJ-MM-DD).");
  const opnieuw = body.opnieuw === true;
  const alGestuurd = new Set(
    (
      await ctx.env.DB.prepare("SELECT day FROM plan WHERE household_id = ? AND day >= ? AND day <= ? AND sent_at IS NOT NULL")
        .bind(auth.wie.huis, van, plusDagen(van, 6))
        .all<{ day: string }>()
    ).results.map((r) => r.day),
  );
  // Een dag die al op de lijst stond, gaat er niet nog een keer op (tenzij uitdrukkelijk "opnieuw").
  const dagen = (await weekVan(ctx, auth, van)).filter((d) => opnieuw || !alGestuurd.has(d.dag));
  const alOpLijst = opnieuw ? 0 : alGestuurd.size;
  const namen = (await voorraadVan(ctx, auth)).map((v) => v.naam);
  let overgeslagen = 0;
  for (const d of dagen) {
    const r = await ctx.env.DB.prepare("SELECT ingredients, servings FROM recipes WHERE id = ? AND household_id = ?")
      .bind(d.recept, auth.wie.huis)
      .first<{ ingredients: string; servings: number }>();
    if (!r) continue;
    let ingredienten: string[] = [];
    try {
      const x: unknown = JSON.parse(r.ingredients);
      ingredienten = Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : [];
    } catch {
      ingredienten = [];
    }
    const factor = d.porties / (r.servings || d.porties);
    const nodig = ingredienten.filter((i) => {
      const weg = inVoorraad(i, namen);
      if (weg) overgeslagen++;
      return !weg;
    });
    if (nodig.length) await voegToe(ctx, auth, nodig.map((i) => scaleIng(i, factor, { lijst: true })), d.receptNaam);
    await ctx.env.DB.prepare("UPDATE plan SET sent_at = ? WHERE household_id = ? AND day = ?").bind(Date.now(), auth.wie.huis, d.dag).run();
  }
  return json({ lijst: await lijstVan(ctx, auth), overgeslagen, nieuw: dagen.length, alOpLijst });
}

async function afvinken(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const gedaan = (await readJson(ctx.request, 500)).gedaan === true;
  const uit = await ctx.env.DB.prepare("UPDATE shopping SET done_at = ? WHERE id = ? AND household_id = ?")
    .bind(gedaan ? Date.now() : null, ctx.id ?? "", auth.wie.huis)
    .run();
  if (!uit.meta.changes) throw nietGevonden();
  return json({ lijst: await lijstVan(ctx, auth) });
}

/** Afgevinkte boodschappen opruimen; ze gaan desgewenst naar de voorraad. */
async function gedaanWeg(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "schrijven");
  const naarVoorraad = (await readJson(ctx.request, 500)).naarVoorraad === true;
  if (naarVoorraad) {
    const gedaan = (await lijstVan(ctx, auth)).filter((b) => b.gedaan);
    const bestaand = (await voorraadVan(ctx, auth)).map((v) => normName(v.naam));
    const nu = Date.now();
    const nieuw = [...new Set(gedaan.map((b) => parseIng(b.tekst).name.replace(/\(.*?\)/g, " ").trim()).filter(Boolean))].filter(
      (n) => !bestaand.includes(normName(n)),
    );
    if (bestaand.length + nieuw.length <= MAX_VOORRAAD && nieuw.length) {
      await ctx.env.DB.batch(
        nieuw.map((n, i) =>
          ctx.env.DB.prepare("INSERT INTO pantry (id, household_id, name, created_at) VALUES (?, ?, ?, ?)").bind(`v_${randomToken(9)}`, auth.wie.huis, n.slice(0, 60), nu + i),
        ),
      );
    }
  }
  await ctx.env.DB.prepare("DELETE FROM shopping WHERE household_id = ? AND done_at IS NOT NULL").bind(auth.wie.huis).run();
  return json({ lijst: await lijstVan(ctx, auth), voorraad: await voorraadVan(ctx, auth) });
}

export const plannen: Onderdeel = {
  vast: {
    "GET /api/week": week,
    "GET /api/voorraad": voorraad,
    "POST /api/voorraad": voorraadErbij,
    "GET /api/boodschappen": boodschappen,
    "POST /api/boodschappen": boodschapErbij,
    "POST /api/boodschappen/week": weekNaarBoodschappen,
    "POST /api/boodschappen/opruimen": gedaanWeg,
  },
  metId: [
    ["PUT", /^\/api\/week\/(\d{4}-\d{2}-\d{2})$/, zetDag],
    ["DELETE", /^\/api\/week\/(\d{4}-\d{2}-\d{2})$/, wisDag],
    ["DELETE", /^\/api\/voorraad\/(v_[A-Za-z0-9_-]{4,40})$/, voorraadWeg],
    ["PUT", /^\/api\/boodschappen\/(b_[A-Za-z0-9_-]{4,40})$/, afvinken],
  ],
};

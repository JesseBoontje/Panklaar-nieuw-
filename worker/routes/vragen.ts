// Onderdeel vragen tijdens het koken (B4d). De app probeert eerst zelf (zonder AI); dit is de AI-route.
import { waarschuwingen } from "../../shared/gezin.ts";
import type { Gezinslid } from "../../shared/gezin.ts";
import { scaleIng } from "../../shared/ingredient.ts";
import { schaalStap } from "../../shared/kookstap.ts";
import { beantwoordVraag } from "../ai.ts";
import { HttpError, json, readJson } from "../http.ts";
import { rem } from "../rem.ts";
import { requireUser } from "../session.ts";
import { leesEen, naarRecept } from "./recepten.ts";
import type { Ctx, Onderdeel } from "./typen.ts";

async function vraag(ctx: Ctx): Promise<Response> {
  const auth = await requireUser(ctx.env, ctx.request);
  await rem(ctx.env, ctx.request, "ai");
  const body = await readJson(ctx.request, 3000);
  const tekst = typeof body.vraag === "string" ? body.vraag.trim() : "";
  if (tekst.length < 3 || tekst.length > 300) throw new HttpError(400, "Stel een vraag van 3 tot 300 tekens.");
  const id = typeof body.recept === "string" ? body.recept : "";
  const recept = naarRecept(await leesEen(ctx, auth, id), auth);
  const porties = typeof body.porties === "number" && body.porties >= 1 && body.porties <= 24 ? body.porties : recept.porties;
  const stap = typeof body.stap === "number" && Number.isInteger(body.stap) && body.stap >= 0 ? Math.min(body.stap, Math.max(0, recept.stappen.length - 1)) : 0;
  // Wat er voor wie mee-eet geldt, zonder namen.
  const { results } = await ctx.env.DB.prepare(
    "SELECT stages, allergies, allergy_text, eats FROM members WHERE household_id = ? AND deleted_at IS NULL AND eats = 1",
  )
    .bind(auth.wie.huis)
    .all<{ stages: string; allergies: string; allergy_text: string; eats: number }>();
  const leden: Gezinslid[] = results.map((r, i) => ({
    id: String(i),
    naam: "iemand",
    situaties: JSON.parse(r.stages) as string[],
    allergenen: JSON.parse(r.allergies) as string[],
    eigenAllergie: r.allergy_text,
    eetMee: true,
    notitie: "",
  }));
  const letOp = [...new Set(waarschuwingen(recept, leden).map((w) => w.waarschuwing.replace(/iemand/g, "een gezinslid")))];
  const antwoord = await beantwoordVraag(
    ctx.env,
    auth.wie,
    {
      naam: recept.naam,
      ingredienten: recept.ingredienten.map((i) => scaleIng(i, porties / recept.porties)),
      stappen: recept.stappen.map((s) => schaalStap(s, recept.ingredienten, porties / recept.porties)),
      stap,
      letOp,
    },
    tekst,
  );
  return json({ antwoord });
}

export const vragen: Onderdeel = {
  vast: { "POST /api/vraag": vraag },
};

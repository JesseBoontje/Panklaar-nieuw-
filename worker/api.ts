// De API van Panklaar: zoekt het juiste onderdeel bij een adres. De onderdelen staan in worker/routes/.
import type { Env } from "./env.ts";
import { HttpError, json, sameOrigin } from "./http.ts";
import { inloggen } from "./routes/inloggen.ts";
import { fotos } from "./routes/fotos.ts";
import { gezin } from "./routes/gezin.ts";
import { plannen } from "./routes/plannen.ts";
import { inladen } from "./routes/inladen.ts";
import { koppeling } from "./routes/koppeling.ts";
import { recepten } from "./routes/recepten.ts";
import { timers } from "./routes/timers.ts";
import { vragen } from "./routes/vragen.ts";
import type { Handler, Onderdeel } from "./routes/typen.ts";

/** Alle onderdelen. Alleen de architect voegt hier een regel toe. */
const ONDERDELEN: Onderdeel[] = [inloggen, recepten, fotos, timers, inladen, gezin, plannen, vragen, koppeling];

const VAST: Record<string, Handler> = {};
const MET_ID: [string, RegExp, Handler][] = [];
for (const o of ONDERDELEN) {
  for (const [sleutel, handler] of Object.entries(o.vast)) {
    if (VAST[sleutel]) throw new Error(`Adres staat dubbel: ${sleutel}`);
    VAST[sleutel] = handler;
  }
  MET_ID.push(...(o.metId ?? []));
}

function zoekRoute(methode: string, pad: string): { handler: Handler; id?: string } | "verkeerdeMethode" | null {
  const vast = VAST[`${methode} ${pad}`];
  if (vast) return { handler: vast };
  let bestaat = Object.keys(VAST).some((route) => route.endsWith(` ${pad}`));
  for (const [m, patroon, handler] of MET_ID) {
    const gevonden = patroon.exec(pad);
    if (!gevonden) continue;
    if (m === methode) return { handler, id: gevonden[1] };
    bestaat = true;
  }
  return bestaat ? "verkeerdeMethode" : null;
}

export async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  try {
    const route = zoekRoute(request.method, url.pathname);
    if (route === "verkeerdeMethode") throw new HttpError(405, "Dat kan hier niet.");
    if (!route) throw new HttpError(404, "Onbekend adres.");
    // Alles wat iets verandert, moet van Panklaar zelf komen (bescherming tegen andere sites).
    if (request.method !== "GET" && !sameOrigin(request)) throw new HttpError(403, "Verzoek geweigerd.");
    return await route.handler({ request, env, url, id: route.id });
  } catch (err) {
    if (err instanceof HttpError) return json({ fout: err.message }, err.status);
    // Alleen de foutmelding loggen (zonder verzoek of sleutel), zodat duidelijk is wat er misging.
    console.error("Panklaar API-fout", url.pathname, err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    return json({ fout: "Er ging iets mis bij Panklaar. Probeer het zo nog eens." }, 500);
  }
}

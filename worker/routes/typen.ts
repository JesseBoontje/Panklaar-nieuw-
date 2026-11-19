// Gedeelde vorm van een onderdeel van de API. Elk onderdeel (inloggen, recepten, ...) heeft een eigen bestand
// in worker/routes/ en staat één keer in de lijst ONDERDELEN in worker/api.ts. Zo raken twee bouwers nooit
// hetzelfde bestand.
import type { Env } from "../env.ts";

export interface Ctx {
  request: Request;
  env: Env;
  url: URL;
  id?: string;
}

export type Handler = (ctx: Ctx) => Promise<Response>;

export interface Onderdeel {
  /** Vaste adressen, als "METHODE /api/pad". */
  vast: Record<string, Handler>;
  /** Adressen met een id erin: methode, patroon (met één groep voor de id), handler. */
  metId?: [string, RegExp, Handler][];
}

import { handleApi } from "./api.ts";
import type { Env } from "./env.ts";
import { mcpHandler } from "./koppeling/mcp.ts";
import { autoriseer, isPanklaarAdres, providerVoor, weigerVreemdeApp } from "./koppeling/oauth.ts";

export { TimerWekker } from "./wekker.ts";

/** De app zelf: de API, de pagina /authorize van de Claude-koppeling, en de statische bestanden. */
const app = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env, url);
    if (url.pathname === "/authorize" && request.method === "GET" && isPanklaarAdres(url.origin)) return autoriseer(request, env);
    // De app zelf (HTML, scripts, plaatjes) komt uit de statische bestanden.
    return env.ASSETS.fetch(request);
  },
};

/** Paden van de Claude-koppeling (B7): die gaan door de OAuth-laag. */
function isKoppelPad(pad: string): boolean {
  return pad === "/mcp" || pad.startsWith("/mcp/") || pad === "/authorize" || pad.startsWith("/oauth/") || pad.startsWith("/.well-known/oauth-");
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (isKoppelPad(url.pathname)) {
      if (!env.OAUTH_KV || !isPanklaarAdres(url.origin)) return new Response("De koppeling met Claude staat hier niet aan.", { status: 404 });
      if (url.pathname === "/oauth/register" && request.method === "POST") {
        const weiger = await weigerVreemdeApp(request);
        if (weiger) return weiger;
      }
      return providerVoor(url.origin, mcpHandler, app).fetch(request, env, ctx);
    }
    return app.fetch(request, env);
  },
} satisfies ExportedHandler<Env>;

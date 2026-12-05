import { handleApi } from "./api.ts";
import type { Env } from "./env.ts";

export { TimerWekker } from "./wekker.ts";

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env, url);
    // De app zelf (HTML, scripts, plaatjes) komt uit de statische bestanden.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

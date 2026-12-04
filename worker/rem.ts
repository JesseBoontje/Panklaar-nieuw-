import type { Env } from "./env.ts";
import { HttpError } from "./http.ts";

/** Per internetadres een beperkt aantal pogingen per minuut. */
export async function rem(env: Env, request: Request, soort: string): Promise<void> {
  if (!env.RATE) return;
  const ip = request.headers.get("CF-Connecting-IP") ?? "onbekend";
  const { success } = await env.RATE.limit({ key: `${soort}:${ip}` });
  if (!success) throw new HttpError(429, "Even rustig aan. Probeer het over een minuut nog eens.");
}

// Stap B3b: timers op de server (wekker) en meldingen aanmelden. Een echte melding naar Apple kan lokaal niet;
// we kijken of de wekker op tijd afgaat en de timer als verstuurd markeert.
import { expect, test } from "@playwright/test";
import { ADRES, sessieVoor, sql, vreemdHuis } from "./hulp.ts";

const b64url = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString("base64url");

test("timer op de server: wekker gaat af, stoppen kan alleen de eigenaar, aanmelden alleen bij echte push-diensten", async ({ playwright }) => {
  const jesse = sql("SELECT id FROM users WHERE name = 'Jesse'")[0] as { id: string };
  const j = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${await sessieVoor(jesse.id)}` } });
  const buur = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${(await vreemdHuis()).koekje}` } });

  // Sleutel voor meldingen: door de server gemaakt, 65 bytes, elke keer dezelfde.
  const s1 = (await (await j.get("/api/push/sleutel")).json()).sleutel as string;
  const s2 = (await (await buur.get("/api/push/sleutel")).json()).sleutel as string;
  expect(Buffer.from(s1, "base64url").length).toBe(65);
  expect(s2).toBe(s1);

  // Aanmelden.
  const paar = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const p256dh = b64url(await crypto.subtle.exportKey("raw", paar.publicKey));
  const auth = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const aanmelden = (endpoint: string, keys: object = { p256dh, auth }) => j.post("/api/push/abonnement", { data: { endpoint, keys } });
  expect((await aanmelden("https://web.push.apple.com/QGtest")).status()).toBe(200);
  expect((await aanmelden("https://kwaad.example/push")).status()).toBe(400);
  expect((await aanmelden("http://web.push.apple.com/x")).status()).toBe(400);
  expect((await aanmelden("https://web.push.apple.com/x", { p256dh: "kort", auth })).status()).toBe(400);
  expect(sql("SELECT COUNT(*) AS n FROM push_subscriptions")[0]).toEqual({ n: 1 });

  // Een timer van 1,2 seconde: de wekker gaat af en markeert hem als verstuurd.
  expect((await j.post("/api/timers", { data: { id: "t_snel_1", label: "eitje", minuten: 0.02 } })).status()).toBe(201);
  await expect.poll(() => (sql("SELECT sent_at FROM timers WHERE id = 't_snel_1'")[0] as { sent_at: number | null }).sent_at, { timeout: 15_000 }).not.toBeNull();

  // Een timer stoppen: de buren kunnen dat niet, Jesse wel; daarna gaat hij niet meer af.
  expect((await j.post("/api/timers", { data: { id: "t_lang_1", label: "rijst", minuten: 0.05 } })).status()).toBe(201);
  await buur.delete("/api/timers/t_lang_1");
  expect(sql("SELECT stopped_at FROM timers WHERE id = 't_lang_1'")[0]).toEqual({ stopped_at: null });
  await j.delete("/api/timers/t_lang_1");
  await new Promise((r) => setTimeout(r, 5000));
  expect(sql("SELECT stopped_at IS NOT NULL AS gestopt, sent_at FROM timers WHERE id = 't_lang_1'")[0]).toEqual({ gestopt: 1, sent_at: null });

  // Rare timers.
  for (const data of [{ id: "x", label: "a", minuten: 1 }, { id: "t_goed_2", label: "", minuten: 1 }, { id: "t_goed_3", label: "a", minuten: 601 }, { id: "t_goed_4", label: "a", minuten: -1 }]) {
    expect((await j.post("/api/timers", { data })).status()).toBe(400);
  }
  expect((await j.post("/api/timers", { data: { id: "t_snel_1", label: "dubbel", minuten: 1 } })).status()).toBe(409);
  const los = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES } });
  expect((await los.post("/api/timers", { data: { id: "t_los_1", label: "a", minuten: 1 } })).status()).toBe(401);
  expect((await los.get("/api/push/sleutel")).status()).toBe(401);
  for (const c of [j, buur, los]) await c.dispose();
});

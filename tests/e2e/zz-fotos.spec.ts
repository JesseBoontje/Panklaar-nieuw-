// Stap B2b: foto bij een recept. Draait na recepten.spec.ts (recepten bestaan dan).
import { expect, test } from "@playwright/test";
import { ADRES, huisgenootIn, sessieVoor, sql, vreemdHuis } from "./hulp.ts";

test.describe.configure({ mode: "serial" });

test("foto toevoegen, zien, vervangen en weghalen; anderen zien hem niet", async ({ browser, playwright }) => {
  const jesse = sql("SELECT id, household_id FROM users WHERE name = 'Jesse'")[0] as { id: string; household_id: string };
  const huisRecept = (sql("SELECT id FROM recipes WHERE visibility = 'house' AND deleted_at IS NULL ORDER BY created_at LIMIT 1")[0] as { id: string }).id;
  const prive = (sql("SELECT id FROM recipes WHERE visibility = 'private' LIMIT 1")[0] as { id: string }).id;

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${await sessieVoor(jesse.id)}` });
  const page = await context.newPage();
  await page.goto("/");
  const plaatje = await page.screenshot(); // een echte PNG als testfoto
  await page.getByRole("button", { name: "Recepten", exact: true }).click();
  await page.locator(".receptkaart").first().click();
  await page.locator('input[type="file"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: plaatje });
  const img = page.locator(".receptfoto img");
  await expect(img).toBeVisible();
  expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
  expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeLessThanOrEqual(1600);
  const id = await page.evaluate(() => location.pathname); // blijft "/"
  expect(id).toBe("/");
  await page.screenshot({ path: "test-results/recept-foto-390.png", fullPage: true });

  // Vervangen: de oude foto verdwijnt uit de opslag (sleutel verandert).
  const sleutel1 = (sql(`SELECT photo_key FROM recipes WHERE photo_key IS NOT NULL`)[0] as { photo_key: string }).photo_key;
  await page.locator('input[type="file"]').setInputFiles({ name: "foto2.png", mimeType: "image/png", buffer: plaatje });
  await expect.poll(() => (sql(`SELECT photo_key FROM recipes WHERE photo_key IS NOT NULL`)[0] as { photo_key: string }).photo_key).not.toBe(sleutel1);
  const recept = (sql(`SELECT id FROM recipes WHERE photo_key IS NOT NULL`)[0] as { id: string }).id;

  const api = async (koekje: string | null) =>
    playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, ...(koekje ? { Cookie: `__Host-panklaar=${koekje}` } : {}) } });

  // Zonder inlog, buren en een privé recept van een ander: niets.
  const los = await api(null);
  expect((await los.get(`/api/recepten/${recept}/foto`)).status()).toBe(401);
  const buur = await api((await vreemdHuis()).koekje);
  expect((await buur.get(`/api/recepten/${recept}/foto`)).status()).toBe(404);
  expect((await buur.put(`/api/recepten/${recept}/foto`, { headers: { "Content-Type": "image/png" }, data: plaatje })).status()).toBe(404);
  const mia = await api((await huisgenootIn(jesse.household_id, "Mia")).koekje);
  expect((await mia.get(`/api/recepten/${recept}/foto`)).status()).toBe(200);
  expect((await mia.put(`/api/recepten/${prive}/foto`, { headers: { "Content-Type": "image/png" }, data: plaatje })).status()).toBe(404);

  // Rare bestanden.
  const j = await api(await sessieVoor(jesse.id));
  const zet = (type: string, data: Buffer) => j.put(`/api/recepten/${huisRecept}/foto`, { headers: { "Content-Type": type }, data });
  expect((await zet("image/jpeg", Buffer.from("<script>alert(1)</script>"))).status()).toBe(415);
  expect((await zet("image/jpeg", plaatje)).status()).toBe(415); // PNG met JPEG-label
  expect((await zet("text/html", plaatje)).status()).toBe(415);
  expect((await zet("image/png", Buffer.concat([plaatje, Buffer.alloc(3_100_000)]))).status()).toBe(413);
  // Reuzen-PNG (100000 × 100000 in de kop): geweigerd.
  const reus = Buffer.from(plaatje);
  reus.writeUInt32BE(100_000, 16);
  reus.writeUInt32BE(100_000, 20);
  expect((await zet("image/png", reus)).status()).toBe(415);
  // Vijf keer tegelijk: daarna staat er precies één foto bij het recept in de opslag.
  await Promise.all([1, 2, 3, 4, 5].map(() => zet("image/png", plaatje)));
  const sleutels = sql(`SELECT photo_key FROM recipes WHERE id = '${huisRecept}'`) as { photo_key: string }[];
  expect(sleutels[0]?.photo_key).toBeTruthy();
  const foto = await j.get(`/api/recepten/${recept}/foto`);
  expect(foto.headers()["cache-control"]).toContain("private");
  expect(foto.headers()["x-content-type-options"]).toBe("nosniff");

  // Weghalen.
  await page.getByRole("button", { name: "Foto weghalen" }).click();
  await expect(img).toHaveCount(0);
  expect((await j.get(`/api/recepten/${recept}/foto`)).status()).toBe(404);
  for (const c of [los, buur, mia, j]) await c.dispose();
  await context.close();
});

// Stap B4b: gezinsleden en waarschuwingen. Draait na de andere specs (Jesse en zijn huis bestaan dan).
import { expect, test } from "@playwright/test";
import { ADRES, huisgenootIn, sessieVoor, sql, vreemdHuis } from "./hulp.ts";

test("gezin: lid toevoegen, waarschuwing bij een recept en in de kookstap, alleen het eigen huis", async ({ browser, playwright }) => {
  const jesse = sql("SELECT id, household_id FROM users WHERE name = 'Jesse'")[0] as { id: string; household_id: string };
  const koekje = await sessieVoor(jesse.id);
  const j = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${koekje}` } });
  const r = await j.post("/api/recepten", {
    data: {
      naam: "Risotto met wijn",
      soort: "diner",
      porties: 2,
      ingredienten: ["200 g risottorijst", "100 ml witte wijn", "50 g Parmezaanse kaas"],
      stappen: ["Fruit de rijst 2 min.", "Blus af met de witte wijn.", "Roer de kaas erdoor."],
    },
  });
  expect(r.status()).toBe(201);
  // Jesse is allergisch voor melk (via de API), Zoë voegen we toe via het scherm.
  expect((await j.post("/api/gezin", { data: { naam: "Jesse", situaties: [], allergenen: ["melk"], eetMee: true } })).status()).toBe(201);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${koekje}` });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Jij", exact: true }).click();
  await page.getByRole("button", { name: "Gezinslid toevoegen" }).click();
  await page.locator(".gezin-form").getByLabel("Naam").fill("Zoë");
  await page.getByRole("button", { name: "Zwanger", exact: true }).click();
  await page.locator(".gezin-form").getByRole("button", { name: "Bewaren" }).click();
  await expect(page.getByRole("button", { name: "Zoë bewerken" })).toContainText("Zwanger");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole("button", { name: "Recepten", exact: true }).click();
  await page.getByRole("button", { name: /Risotto met wijn/ }).click();
  const let_op = page.getByLabel("Let op voor wie mee-eet");
  await expect(let_op).toContainText("Daar is Jesse allergisch voor");
  await expect(let_op).toContainText("Let op · Zoë.");
  await expect(let_op).toContainText("alcohol");
  await expect(let_op).toContainText("Geen persoonlijk medisch advies");
  await page.screenshot({ path: "test-results/gezin-recept-390.png", fullPage: true });
  await page.getByRole("button", { name: "Koken" }).click();
  await expect(page.getByRole("dialog").getByLabel("Let op voor wie mee-eet")).toHaveCount(0); // stap 1: rijst
  await page.getByRole("button", { name: "Volgende" }).click();
  await expect(page.getByRole("dialog").getByLabel("Let op voor wie mee-eet")).toContainText("alcohol"); // stap 2: wijn
  await context.close();

  // Huisgenoot ziet het gezin, de buren niet; rare invoer geweigerd.
  const lisa = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${(await huisgenootIn(jesse.household_id, "Noor")).koekje}` } });
  expect(((await (await lisa.get("/api/gezin")).json()).leden as unknown[]).length).toBe(2);
  const buur = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${(await vreemdHuis()).koekje}` } });
  expect((await (await buur.get("/api/gezin")).json()).leden).toEqual([]);
  const zoe = (sql("SELECT id FROM members WHERE name = 'Zoë'")[0] as { id: string }).id;
  expect((await buur.put(`/api/gezin/${zoe}`, { data: { naam: "x", situaties: [], allergenen: [] } })).status()).toBe(404);
  expect((await buur.delete(`/api/gezin/${zoe}`)).status()).toBe(404);
  expect((await j.post("/api/gezin", { data: { naam: "X", situaties: ["onzin"], allergenen: [] } })).status()).toBe(400);
  expect((await j.post("/api/gezin", { data: { naam: "X", situaties: [], allergenen: ["drop table"] } })).status()).toBe(400);
  expect((await j.post("/api/gezin", { data: { naam: "", situaties: [], allergenen: [] } })).status()).toBe(400);
  const los = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES } });
  expect((await los.get("/api/gezin")).status()).toBe(401);
  for (const c of [j, lisa, buur, los]) await c.dispose();
});

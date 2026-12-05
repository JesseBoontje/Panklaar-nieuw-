// Stap B4c: week plannen, boodschappen (opgeteld, omgerekend, zonder voorraad) en voorraad.
import { expect, test } from "@playwright/test";
import { ADRES, huisgenootIn, sessieVoor, sql, vreemdHuis } from "./hulp.ts";

const dag = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test("week: plannen, naar boodschappen, afvinken naar voorraad; alleen het eigen huis", async ({ browser, playwright }) => {
  const jesse = sql("SELECT id, household_id FROM users WHERE name = 'Jesse'")[0] as { id: string; household_id: string };
  const koekje = await sessieVoor(jesse.id);
  const j = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${koekje}` } });
  // Een recept voor 2 met risottorijst en citroen; morgen staat het voor 4 gepland, overmorgen voor 2.
  const recept = (await (await j.post("/api/recepten", { data: { naam: "Weekrisotto", soort: "diner", porties: 2, ingredienten: ["200 g risottorijst", "0,5 citroen", "2 el olijfolie"], stappen: [] } })).json()).recept.id as string;
  expect((await j.put(`/api/week/${dag(2)}`, { data: { recept, kok: jesse.id, porties: 2 } })).status()).toBe(200);
  await j.post("/api/voorraad", { data: { naam: "olijfolie" } });

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${koekje}` });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await page.locator(".weekdag").nth(1).getByRole("button", { name: "Plan" }).click();
  await page.locator(".weekdag").nth(1).getByLabel("Recept").selectOption(recept);
  await page.locator(".weekdag").nth(1).getByRole("button", { name: "Meer porties" }).click();
  await page.locator(".weekdag").nth(1).getByRole("button", { name: "Meer porties" }).click();
  await page.locator(".weekdag").nth(1).getByRole("button", { name: "Bewaren" }).click();
  await expect(page.locator(".weekdag").nth(1)).toContainText("Weekrisotto · 4 porties · Jesse kookt");
  await page.getByRole("button", { name: "Week naar boodschappen" }).click();
  await expect(page.getByRole("status")).toContainText("2 ingrediënt(en) overgeslagen"); // olijfolie, op beide dagen
  await page.getByRole("button", { name: "Week naar boodschappen" }).click();
  await expect(page.getByRole("status")).toContainText("Alles van deze week stond al op de boodschappenlijst.");
  // Morgen 4 porties (×2) + overmorgen 2 porties: 400 + 200 = 600 g rijst, 1 + 0,5 = 1,5 citroen; olijfolie staat in de voorraad.
  const regels = page.locator(".boodschappen li");
  await expect(regels).toHaveText([/^600 g risottorijst · Weekrisotto$/, /^1,5 citroen · Weekrisotto$/]);
  await page.getByLabel("Boodschap toevoegen").fill("1 l melk");
  await page.getByRole("button", { name: "Toevoegen" }).click();
  await expect(regels).toHaveCount(3);
  await regels.filter({ hasText: "risottorijst" }).getByRole("checkbox").check();
  await expect(regels.filter({ hasText: "risottorijst" }).locator("label")).toHaveClass(/gedaan/);
  await page.getByRole("button", { name: "Afgevinkt naar voorraad" }).click();
  await expect(regels).toHaveCount(2);
  await expect(page.getByRole("button", { name: "risottorijst uit voorraad halen" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "test-results/week-390.png", fullPage: true });
  await context.close();

  // Huisgenoot ziet dezelfde lijst; de buren niets en kunnen niets plannen of afvinken.
  const noor = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${(await huisgenootIn(jesse.household_id, "Fien")).koekje}` } });
  expect(((await (await noor.get("/api/boodschappen")).json()).lijst as unknown[]).length).toBe(2);
  const buurKoekje = (await vreemdHuis()).koekje;
  const buur = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${buurKoekje}` } });
  expect((await (await buur.get("/api/boodschappen")).json()).lijst).toEqual([]);
  expect((await (await buur.get(`/api/week?van=${dag(0)}`)).json()).week).toEqual([]);
  expect((await buur.put(`/api/week/${dag(3)}`, { data: { recept, porties: 2 } })).status()).toBe(404);
  const id = (sql("SELECT id FROM shopping LIMIT 1")[0] as { id: string }).id;
  expect((await buur.put(`/api/boodschappen/${id}`, { data: { gedaan: true } })).status()).toBe(404);
  // Kok uit een ander huis, rare dag, te veel porties.
  const buurId = (sql("SELECT id FROM users WHERE name = 'Buurman' LIMIT 1")[0] as { id: string }).id;
  expect((await j.put(`/api/week/${dag(3)}`, { data: { recept, kok: buurId, porties: 2 } })).status()).toBe(400);
  expect((await j.put("/api/week/2026-02-31", { data: { recept, porties: 2 } })).status()).toBe(400);
  expect((await j.put(`/api/week/${dag(3)}`, { data: { recept, porties: 99 } })).status()).toBe(400);
  for (const c of [j, noor, buur]) await c.dispose();
});

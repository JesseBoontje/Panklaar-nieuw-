// Stap B4a: recept inladen. Zonder Anthropic-sleutel (lokaal) moet de app netjes zeggen dat de AI nog niet aanstaat.
import { expect, test } from "@playwright/test";
import { ADRES, sessieVoor, sql } from "./hulp.ts";

test("inladen: scherm, nette meldingen, rare adressen geweigerd, alleen met inlog", async ({ browser, playwright }) => {
  const jesse = sql("SELECT id FROM users WHERE name = 'Jesse'")[0] as { id: string };
  const koekje = await sessieVoor(jesse.id);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${koekje}` });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Recepten", exact: true }).click();
  await page.getByRole("button", { name: /Recept inladen/ }).click();
  await expect(page.getByRole("heading", { name: "Recept inladen" })).toBeVisible();
  await page.getByPlaceholder("https://…").fill("http://127.0.0.1/geheim");
  await page.getByRole("button", { name: "Ophalen" }).click();
  await expect(page.getByRole("alert")).toContainText("kan Panklaar niet openen");
  await page.getByLabel("Plak de tekst van een recept").fill("Pasta: kook 300 g pasta 9 min en meng met pesto. Klaar.");
  await page.getByRole("button", { name: "Uitlezen" }).click();
  await expect(page.getByRole("alert")).toContainText("Anthropic-sleutel ontbreekt");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "test-results/inladen-390.png", fullPage: true });
  await context.close();

  const los = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES } });
  for (const pad of ["/api/inladen/tekst", "/api/inladen/link", "/api/inladen/foto"]) expect((await los.post(pad, { data: {} })).status(), pad).toBe(401);
  await los.dispose();
  const j = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${koekje}` } });
  expect((await j.post("/api/inladen/foto", { headers: { "Content-Type": "image/jpeg" }, data: Buffer.from("<svg/>") })).status()).toBe(415);
  expect((await j.post("/api/inladen/tekst", { data: { tekst: "kort" } })).status()).toBe(400);
  await j.dispose();
});

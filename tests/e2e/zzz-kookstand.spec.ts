// Stap B3a: kookstand, timer, scherm aan, zonder bereik. Draait na de andere specs (recepten bestaan dan).
import { expect, test } from "@playwright/test";
import { sessieVoor, sql } from "./hulp.ts";

test("koken: stappen, hoeveelheden per stap, timer gaat af, zonder bereik verder", async ({ browser }) => {
  const jesse = sql("SELECT id FROM users WHERE name = 'Jesse'")[0] as { id: string };
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${await sessieVoor(jesse.id)}` });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Recepten", exact: true }).click();
  await page.getByRole("button", { name: /Risotto van Lisa/ }).click();
  await page.getByRole("button", { name: "Meer porties" }).click(); // 2 → 3 porties
  await page.getByRole("button", { name: "Koken" }).click();

  const kook = page.getByRole("dialog", { name: /Koken/ });
  await expect(kook.getByText("Stap 1 van 2")).toBeVisible();
  await expect(kook.getByText("Verwarm de bouillon.")).toBeVisible();
  await expect(kook.getByLabel("Hoeveelheden bij deze stap").locator("li")).toHaveText(["1350 ml kippenbouillon"]); // 900 × 1,5
  await kook.getByRole("button", { name: "Volgende" }).click();
  await expect(kook.getByText("Stap 2 van 2")).toBeVisible();
  await expect(kook.getByLabel("Hoeveelheden bij deze stap").locator("li")).toHaveText(["± 3 tenen knoflook"]); // 2 × 1,5^0,75 = 2,7 → 3 (knoflook gaat minder hard)
  await expect(kook.getByLabel("Timer voor")).toHaveValue("Knoflook");
  // Vraag uit het recept zelf (zonder AI): 3 porties → 300 g rijst.
  await kook.getByLabel("Vraag over het recept").fill("Hoeveel rijst?");
  await kook.getByRole("button", { name: "Vragen" }).click();
  await expect(kook.getByRole("status").filter({ hasText: "Uit het recept" })).toContainText("300 g risottorijst");
  await kook.getByRole("button", { name: "Weg" }).click();
  // Een vraag voor de AI: lokaal zonder sleutel een nette melding.
  await kook.getByLabel("Vraag over het recept").fill("Kan ik de citroen vervangen?");
  await kook.getByRole("button", { name: "Vragen" }).click();
  await expect(kook.getByRole("status").filter({ hasText: "Antwoord van de AI" })).toContainText("Anthropic-sleutel ontbreekt");
  await kook.getByRole("button", { name: "Weg" }).click();
  await kook.getByRole("button", { name: "Zet timer · 3 min" }).click();
  await expect(kook.locator(".timer-tijd")).toHaveText(/^(3:00|2:5\d)$/);
  await page.screenshot({ path: "test-results/kookstand-390.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // 3 minuten later: de timer is klaar en de melding staat bovenin, ook na sluiten van de kookstand.
  await page.clock.fastForward("03:01");
  await expect(page.getByRole("alert").getByText("klaar")).toBeVisible();
  await kook.getByRole("button", { name: "Klaar" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("alert").getByRole("button", { name: /stoppen/ }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);

  // Zonder bereik: de recepten en het recept komen uit de kopie op het apparaat.
  await context.setOffline(true);
  await page.getByRole("button", { name: "Thuis", exact: true }).click();
  await page.getByRole("button", { name: "Recepten", exact: true }).click();
  await page.getByRole("button", { name: /Risotto van Lisa/ }).click();
  await expect(page.getByRole("heading", { name: "Risotto van Lisa" })).toBeVisible();
  await page.getByRole("button", { name: "Koken" }).click();
  await expect(page.getByText("Stap 1 van 2")).toBeVisible();
  await context.setOffline(false);
  await context.close();
});

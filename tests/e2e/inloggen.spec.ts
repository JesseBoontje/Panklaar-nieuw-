// Stap B1: inrichten, inloggen, huisgenoot, rechten. De tests bouwen op elkaar voort (één verse database).
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ADRES, nepFaceId, sql, vreemdHuis, WELKOMSTCODE } from "./hulp.ts";

test.describe.configure({ mode: "serial" });

let jesse: Page;
let huisgenoot: Page;

async function nieuwePagina(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await nepFaceId(page);
  return page;
}

test("zonder welkomstlink: nog niet ingericht", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Nog niet ingericht" })).toBeVisible();
});

test("een verkeerde welkomstlink werkt niet", async ({ browser }) => {
  const page = await nieuwePagina(browser);
  await page.goto("/#welkom=verkeerde-code-123456789");
  await page.getByLabel("Hoe heet jij?").fill("Inbreker");
  await page.getByLabel("Hoe noemen jullie het huis?").fill("Nep");
  await page.getByRole("button", { name: /instellen/ }).click();
  await expect(page.getByRole("alert")).toContainText("welkomstlink klopt niet");
  await page.context().close();
});

test("Jesse richt Panklaar in met Face ID (code met spaties, link in een open tabblad)", async ({ browser }) => {
  jesse = await nieuwePagina(browser);
  await jesse.goto("/");
  await expect(jesse.getByRole("heading", { name: "Nog niet ingericht" })).toBeVisible();
  await jesse.goto(`/#welkom=${encodeURIComponent(WELKOMSTCODE)}`);
  await jesse.getByLabel("Hoe heet jij?").fill("Jesse");
  await jesse.getByLabel("Hoe noemen jullie het huis?").fill("Ons huis");
  await jesse.getByRole("button", { name: /instellen/ }).click();
  await expect(jesse.getByRole("heading", { name: /, Jesse$/ })).toBeVisible();
  await expect(jesse.getByRole("main").getByText("Ons huis", { exact: true })).toBeVisible();
  await expect(jesse).toHaveURL(`${ADRES}/`); // de code is uit het adres gehaald
});

test("de welkomstlink werkt geen tweede keer", async ({ browser }) => {
  const page = await nieuwePagina(browser);
  await page.goto(`/#welkom=${WELKOMSTCODE}`);
  await page.getByLabel("Hoe heet jij?").fill("Tweede");
  await page.getByLabel("Hoe noemen jullie het huis?").fill("Nog een huis");
  await page.getByRole("button", { name: /instellen/ }).click();
  await expect(page.getByRole("alert")).toContainText("al ingericht");
  await page.context().close();
});

test("Jesse logt opnieuw in met Face ID na uitloggen", async () => {
  await jesse.getByRole("button", { name: "Jij" }).click();
  await jesse.getByRole("button", { name: "Uitloggen op dit apparaat" }).click();
  await expect(jesse.getByRole("button", { name: /Inloggen met|Log in/i }).first()).toBeVisible();
  await jesse.getByRole("button", { name: /Inloggen met|Log in/i }).first().click();
  await expect(jesse.getByRole("heading", { name: /, Jesse$/ })).toBeVisible();
});

test("Jesse nodigt een huisgenoot uit; die komt in hetzelfde huis", async ({ browser }) => {
  await jesse.getByRole("button", { name: "Jij" }).click();
  await jesse.getByRole("button", { name: "Huisgenoot uitnodigen" }).click();
  const link = (await jesse.locator(".link-tekst").textContent()) ?? "";
  expect(link).toMatch(/#uitnodiging=/);

  huisgenoot = await nieuwePagina(browser);
  await huisgenoot.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await huisgenoot.getByRole("textbox").first().fill("Sanne");
  await huisgenoot.getByRole("button", { name: /instellen/ }).click();
  await expect(huisgenoot.getByRole("heading", { name: /, Sanne$/ })).toBeVisible();
  await expect(huisgenoot.getByRole("main").getByText("Ons huis", { exact: true })).toBeVisible();

  // De link werkt maar één keer.
  const derde = await nieuwePagina(browser);
  await derde.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(derde.getByText(/verlopen|al gebruikt|klopt niet/).first()).toBeVisible();
  await derde.context().close();
});

test("een huisgenoot kan niemand uitnodigen of verwijderen", async () => {
  await huisgenoot.getByRole("button", { name: "Jij" }).click();
  await expect(huisgenoot.getByText("Jesse", { exact: true })).toBeVisible();
  await expect(huisgenoot.getByRole("button", { name: "Huisgenoot uitnodigen" })).toHaveCount(0);
  await expect(huisgenoot.getByRole("button", { name: /verwijderen/ })).toHaveCount(0);
  const r = await huisgenoot.request.post("/api/uitnodigingen", { headers: { Origin: ADRES }, data: {} });
  expect(r.status()).toBe(403);
});

test("rechten: zonder inlog kom je nergens bij", async ({ playwright }) => {
  const los = await playwright.request.newContext({ baseURL: ADRES });
  for (const pad of ["/api/huis", "/api/sleutels"]) expect((await los.get(pad)).status(), pad).toBe(401);
  for (const pad of ["/api/uitnodigingen", "/api/koppellink"]) {
    expect((await los.post(pad, { headers: { Origin: ADRES }, data: {} })).status(), pad).toBe(401);
  }
  // Ook geen gegevens via /api/status.
  expect((await (await los.get("/api/status")).json()).ik).toBeNull();
  await los.dispose();
});

test("rechten: een ander huis ziet niets van ons huis", async ({ playwright }) => {
  const buur = await vreemdHuis();
  const page = {
    request: await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Cookie: `__Host-panklaar=${buur.koekje}` } }),
  };
  const huis = await (await page.request.get("/api/huis")).json();
  const namen = (huis.leden as { naam: string }[]).map((l) => l.naam);
  expect(namen).toEqual(["Buurman"]);

  const jesseId = (sql("SELECT id FROM users WHERE name = 'Jesse'")[0] as { id: string }).id;
  const r = await page.request.delete(`/api/huis/leden/${jesseId}`, { headers: { Origin: ADRES } });
  expect([403, 404]).toContain(r.status());
  expect(sql(`SELECT removed_at FROM users WHERE id = '${jesseId}'`)[0]).toEqual({ removed_at: null });
  await page.request.dispose();
});

test("rechten: een andere website mag niets veranderen", async () => {
  const r = await jesse.request.post("/api/uitnodigingen", { headers: { Origin: "https://kwaad.example" }, data: {} });
  expect(r.status()).toBe(403);
});

test("Jesse haalt de huisgenoot uit het huis; die kan nergens meer bij", async () => {
  await jesse.reload();
  await jesse.getByRole("button", { name: "Jij" }).click();
  await jesse.getByRole("button", { name: "Sanne verwijderen" }).click();
  await jesse.getByRole("button", { name: "Ja, verwijder Sanne" }).click();
  await expect(jesse.getByRole("status")).toContainText("Sanne woont niet meer in het huis");
  expect((await huisgenoot.request.get("/api/huis")).status()).toBe(401);
});

test("scherm op 390 pixels: niet zijwaarts scrollen, knoppen groot genoeg", async () => {
  await jesse.setViewportSize({ width: 390, height: 844 });
  for (const tab of ["Thuis", "Jij"]) {
    await jesse.getByRole("button", { name: tab, exact: true }).click();
    const breed = await jesse.evaluate(() => document.documentElement.scrollWidth);
    expect(breed, tab).toBeLessThanOrEqual(390);
    const klein = await jesse.locator("button:visible").evaluateAll((knoppen) =>
      knoppen.filter((k) => k.getBoundingClientRect().height < 48).map((k) => k.textContent),
    );
    expect(klein, tab).toEqual([]);
  }
  await jesse.screenshot({ path: "test-results/jij-390.png", fullPage: true });
  await jesse.getByRole("button", { name: "Thuis", exact: true }).click();
  await jesse.screenshot({ path: "test-results/thuis-390.png", fullPage: true });
});

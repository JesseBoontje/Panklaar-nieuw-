// Stap B2a: recepten maken, bekijken, porties, bewerken, wissen en Terug; huis of privé; andere huizen zien niets.
// Draait na inloggen.spec.ts op dezelfde testdatabase (Jesse en "Ons huis" bestaan dan).
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { ADRES, huisgenootIn, sessieVoor, sql, vreemdHuis } from "./hulp.ts";

test.describe.configure({ mode: "serial" });

let jesse: Page;
let jesseId: string;
let huisId: string;
let lisa: { userId: string; koekje: string };
let receptId: string;
let priveId: string;

async function api(playwright: { request: { newContext: (o: object) => Promise<APIRequestContext> } }, koekje: string) {
  return playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Cookie: `__Host-panklaar=${koekje}`, Origin: ADRES } });
}

test.beforeAll(async ({ browser }) => {
  const rij = sql("SELECT id, household_id FROM users WHERE name = 'Jesse'")[0] as { id: string; household_id: string };
  jesseId = rij.id;
  huisId = rij.household_id;
  lisa = await huisgenootIn(huisId, "Lisa");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${await sessieVoor(jesseId)}` });
  jesse = await context.newPage();
});

test("Jesse maakt de spinazierisotto", async () => {
  await jesse.goto("/");
  await jesse.getByRole("button", { name: "Eerste recept maken" }).click();
  await jesse.getByLabel("Naam").fill("Spinazierisotto met kip");
  await jesse.getByRole("button", { name: "diner", exact: true }).click();
  await jesse.getByLabel("Minuten").fill("40");
  await jesse.getByLabel("Ingrediënten, één per regel (bijv. 200 g risottorijst)").fill(
    "200 g risottorijst\n0,5 citroen\n2 tenen knoflook\n900 ml kippenbouillon\npeper en zout",
  );
  await jesse.getByLabel("Stappen, één per regel").fill("1. Verwarm de bouillon.\n2. Fruit ui en knoflook 3 min.");
  await jesse.getByRole("button", { name: "Bewaren" }).click();
  await expect(jesse.getByRole("heading", { name: "Spinazierisotto met kip" })).toBeVisible();
  await expect(jesse.getByText("Verwarm de bouillon.", { exact: true })).toBeVisible(); // "1. " is eraf gehaald
  receptId = (sql("SELECT id FROM recipes WHERE name = 'Spinazierisotto met kip'")[0] as { id: string }).id;
});

test("porties omrekenen: 2 naar 4 en naar 3", async () => {
  await jesse.getByRole("button", { name: "Meer porties" }).click();
  await jesse.getByRole("button", { name: "Meer porties" }).click();
  const lijst = jesse.locator(".ingredienten li");
  await expect(lijst).toHaveText(["400 g risottorijst", "1 citroen", "± 3 tenen knoflook", "1800 ml kippenbouillon", "peper en zout"]);
  await expect(jesse.getByText("± = kruiden en bakvet gaan minder hard mee")).toBeVisible();
  await jesse.getByRole("button", { name: "Minder porties" }).click();
  await expect(lijst).toHaveText(["300 g risottorijst", "1 citroen", "± 3 tenen knoflook", "1350 ml kippenbouillon", "peper en zout"]);
});

test("bewerken en een privé recept", async ({ playwright }) => {
  await jesse.getByRole("button", { name: "Bewerken" }).click();
  await jesse.getByLabel("Naam").fill("Spinazierisotto");
  await jesse.getByRole("button", { name: "Bewaren" }).click();
  await expect(jesse.getByRole("heading", { name: "Spinazierisotto" })).toBeVisible();

  const j = await api(playwright, await sessieVoor(jesseId));
  const r = await j.post("/api/recepten", {
    data: { naam: "Geheim recept", soort: "zoet", porties: 2, niveau: "makkelijk", ingredienten: ["1 ei"], stappen: [], zichtbaar: "private" },
  });
  expect(r.status()).toBe(201);
  priveId = (await r.json()).recept.id;
  await j.dispose();
});

test("huisgenoot ziet het huisrecept, niet het privé recept, en mag privé niet omzetten", async ({ playwright }) => {
  const l = await api(playwright, lisa.koekje);
  const namen = ((await (await l.get("/api/recepten")).json()).recepten as { naam: string }[]).map((x) => x.naam);
  expect(namen).toEqual(["Spinazierisotto"]);
  expect((await l.get(`/api/recepten/${priveId}`)).status()).toBe(404);
  expect((await l.put(`/api/recepten/${priveId}`, { data: { naam: "x", soort: "zoet", porties: 1, ingredienten: [], stappen: [], revisie: 1 } })).status()).toBe(404);
  expect((await l.delete(`/api/recepten/${priveId}`)).status()).toBe(404);

  // Lisa bewerkt het huisrecept en probeert het privé te maken: de naam verandert, privé niet.
  const oud = (await (await l.get(`/api/recepten/${receptId}`)).json()).recept;
  const r = await l.put(`/api/recepten/${receptId}`, { data: { ...oud, naam: "Risotto van Lisa", zichtbaar: "private", revisie: oud.revisie } });
  expect(r.status()).toBe(200);
  const nieuw = (await r.json()).recept;
  expect(nieuw.naam).toBe("Risotto van Lisa");
  expect(nieuw.zichtbaar).toBe("house");

  // Een oude revisie wordt geweigerd (twee mensen tegelijk).
  expect((await l.put(`/api/recepten/${receptId}`, { data: { ...oud, revisie: oud.revisie } })).status()).toBe(409);
  await l.dispose();
});

test("een ander huis ziet en wijzigt niets", async ({ playwright }) => {
  const buur = await vreemdHuis();
  const b = await api(playwright, buur.koekje);
  expect((await (await b.get("/api/recepten")).json()).recepten).toEqual([]);
  for (const id of [receptId, priveId]) {
    expect((await b.get(`/api/recepten/${id}`)).status()).toBe(404);
    expect((await b.delete(`/api/recepten/${id}`)).status()).toBe(404);
    expect((await b.post(`/api/recepten/${id}/terug`)).status()).toBe(404);
  }
  await b.dispose();
});

test("zonder inlog en met rare invoer", async ({ playwright }) => {
  const los = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES } });
  expect((await los.get("/api/recepten")).status()).toBe(401);
  expect((await los.post("/api/recepten", { data: {} })).status()).toBe(401);
  await los.dispose();
  const j = await api(playwright, await sessieVoor(jesseId));
  const fout = async (data: object) => (await j.post("/api/recepten", { data })).status();
  const goed = { naam: "x", soort: "diner", porties: 2, ingredienten: [], stappen: [] };
  expect(await fout({ ...goed, naam: "" })).toBe(400);
  expect(await fout({ ...goed, soort: "drop table" })).toBe(400);
  expect(await fout({ ...goed, porties: 0 })).toBe(400);
  expect(await fout({ ...goed, minuten: 99999 })).toBe(400);
  expect(await fout({ ...goed, ingredienten: Array(61).fill("1 ui") })).toBe(400);
  expect(await fout({ ...goed, stappen: ["x".repeat(601)] })).toBe(400);
  expect(await fout({ ...goed, naam: "'); DROP TABLE recipes; --" })).toBe(201); // gewoon een naam
  const r = await j.post("/api/recepten", { data: { ...goed, naam: "Stuurtekens", uitleg: "a\u0000b\u0007c\nd" } });
  expect((await r.json()).recept.uitleg).toBe("abc\nd");
  expect(sql("SELECT COUNT(*) AS n FROM recipes")[0]).toEqual({ n: 4 });
  await j.dispose();
});

test("wissen en Terug", async () => {
  await jesse.goto("/");
  await jesse.getByRole("button", { name: "Recepten", exact: true }).click();
  await jesse.getByRole("button", { name: /Risotto van Lisa/ }).click();
  await jesse.getByRole("button", { name: "Wissen" }).click();
  await jesse.getByRole("button", { name: "Ja, wissen" }).click();
  await expect(jesse.getByRole("status")).toContainText("Risotto van Lisa is gewist.");
  await expect(jesse.getByRole("button", { name: /Risotto van Lisa/ })).toHaveCount(0);
  await jesse.getByRole("button", { name: "Terug" }).click();
  await expect(jesse.getByRole("button", { name: /Risotto van Lisa/ })).toBeVisible();
});

test("recepten op 390 pixels: zoeken, soort, geen zijwaarts scrollen, knoppen groot genoeg", async () => {
  await jesse.getByPlaceholder("Zoek een recept").fill("geheim");
  await expect(jesse.locator(".receptkaart")).toHaveCount(1);
  await jesse.getByPlaceholder("Zoek een recept").fill("");
  await jesse.getByRole("button", { name: "zoet", exact: true }).click();
  await expect(jesse.locator(".receptkaart")).toHaveText([/Geheim recept/]);
  expect(await jesse.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const klein = await jesse.locator("button:visible").evaluateAll((k) => k.filter((x) => x.getBoundingClientRect().height < 48).map((x) => x.textContent));
  expect(klein).toEqual([]);
  await jesse.screenshot({ path: "test-results/recepten-390.png", fullPage: true });
  await jesse.getByRole("button", { name: "alles" }).click();
  await jesse.getByRole("button", { name: /Geheim recept/ }).click();
  await jesse.screenshot({ path: "test-results/recept-390.png", fullPage: true });
  await jesse.getByRole("button", { name: "Bewerken" }).click();
  expect(await jesse.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await jesse.screenshot({ path: "test-results/formulier-390.png", fullPage: true });
});

test("bewegende plaatjes per stap, en stil bij Minder beweging", async () => {
  await jesse.goto("/");
  await jesse.getByRole("button", { name: "Recepten", exact: true }).click();
  await jesse.getByRole("button", { name: /Risotto van Lisa/ }).click();
  await expect(jesse.locator(".stappen .beweging")).toHaveCount(2);
  expect(await jesse.locator(".stappen .beweging").evaluateAll((e) => e.map((x) => x.getAttribute("aria-label")))).toEqual([
    "Koken",
    "Bakken in de pan",
  ]);
  const draait = () => jesse.locator(".stappen .beweging .vlam").first().evaluate((e) => getComputedStyle(e).animationName);
  expect(await draait()).toBe("bw-flakker");
  await jesse.screenshot({ path: "test-results/beweging-390.png", fullPage: true });
  await jesse.emulateMedia({ reducedMotion: "reduce" });
  expect(await draait()).toBe("none");
  await jesse.emulateMedia({ reducedMotion: "no-preference" });
});

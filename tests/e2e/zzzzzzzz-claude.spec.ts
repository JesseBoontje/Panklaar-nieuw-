// Stap B7: de Claude-koppeling van begin tot eind, zoals Claude het doet:
// app aanmelden, /authorize, toestaan in Panklaar, toegangsbewijs halen, gereedschap gebruiken, ontkoppelen.
// Claude ziet nooit meer dan de gebruiker zelf: geen privé recept van een huisgenoot, niets van een ander huis.
import { createHash, randomBytes } from "node:crypto";
import { type APIRequestContext, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { ADRES, huisgenootIn, sessieVoor, sql, vreemdHuis } from "./hulp.ts";

const TERUG = "https://claude.ai/api/mcp/auth_callback";
const b64url = (b: Buffer) => b.toString("base64url");

interface Koppeling {
  mcp: (methode: string, params?: object) => Promise<{ status: number; body: Record<string, unknown> }>;
  gereedschap: (naam: string, args?: object) => Promise<{ fout: boolean; inhoud: Record<string, unknown> }>;
}

async function koppel(api: APIRequestContext, page: Page, kies: "Toestaan" | "Weigeren", eerstInloggen?: () => Promise<void>): Promise<Koppeling | null> {
  const reg = await api.post("/oauth/register", { data: { client_name: "Claude", redirect_uris: [TERUG], token_endpoint_auth_method: "none" } });
  expect(reg.status()).toBe(201);
  const { client_id } = (await reg.json()) as { client_id: string };
  const verifier = b64url(randomBytes(32));
  const state = b64url(randomBytes(8));
  const params = new URLSearchParams({
    response_type: "code",
    client_id,
    redirect_uri: TERUG,
    scope: "panklaar:lezen panklaar:schrijven",
    state,
    code_challenge: b64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
    resource: `${ADRES}/mcp`,
  });
  let terugAdres = "";
  await page.route("https://claude.ai/**", async (route) => {
    terugAdres = route.request().url();
    await route.fulfill({ status: 200, contentType: "text/html", body: "<p>terug bij Claude</p>" });
  });
  await page.goto(`/authorize?${params}`);
  await expect(page).toHaveURL(/\/toestaan$/);
  if (eerstInloggen) {
    // Nog niet ingelogd: eerst het inlogscherm; het verzoek wacht tot na het inloggen.
    await expect(page.getByRole("heading", { name: "Welkom terug" })).toBeVisible();
    await eerstInloggen();
    await page.reload();
  }
  await expect(page.getByRole("heading", { name: "Claude wil bij jouw Panklaar" })).toBeVisible();
  await expect(page.getByText("Recepten toevoegen, een dag plannen en boodschappen erbij zetten")).toBeVisible();
  await expect(page.getByText("Daarna ga je terug naar claude.ai.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: kies }).click();
  await expect.poll(() => terugAdres).toContain(TERUG);
  const terug = new URL(terugAdres);
  expect(terug.searchParams.get("state")).toBe(state);
  if (kies === "Weigeren") {
    expect(terug.searchParams.get("error")).toBe("access_denied");
    return null;
  }
  const tok = await api.post("/oauth/token", {
    form: { grant_type: "authorization_code", code: terug.searchParams.get("code") ?? "", redirect_uri: TERUG, client_id, code_verifier: verifier, resource: `${ADRES}/mcp` },
  });
  expect(tok.status()).toBe(200);
  const { access_token, scope } = (await tok.json()) as { access_token: string; scope: string };
  expect(scope).toContain("panklaar:schrijven");
  let nr = 0;
  const mcp = async (methode: string, p: object = {}) => {
    const r = await api.post("/mcp", {
      headers: { Authorization: `Bearer ${access_token}`, Accept: "application/json, text/event-stream", "Content-Type": "application/json", "MCP-Protocol-Version": "2025-06-18" },
      data: { jsonrpc: "2.0", id: ++nr, method: methode, params: p },
    });
    const tekst = await r.text();
    const json = tekst.startsWith("{") ? tekst : (/^data: (.*)$/m.exec(tekst)?.[1] ?? "{}");
    return { status: r.status(), body: JSON.parse(json) as Record<string, unknown> };
  };
  const gereedschap = async (naam: string, args: object = {}) => {
    const { body } = await mcp("tools/call", { name: naam, arguments: args });
    const result = body.result as { content?: { text: string }[]; isError?: boolean } | undefined;
    if (!result) throw new Error(`geen resultaat: ${JSON.stringify(body)}`);
    return { fout: result.isError === true, inhoud: JSON.parse(result.content?.[0]?.text ?? "{}") as Record<string, unknown> };
  };
  return { mcp, gereedschap };
}

let context: BrowserContext;

test.afterEach(async () => {
  await context?.close();
});

test("claude: zonder toegangsbewijs niets, en weigeren geeft geen toegang", async ({ browser, playwright }) => {
  const api = await playwright.request.newContext({ baseURL: ADRES });
  const r = await api.post("/mcp", { data: {} });
  expect(r.status()).toBe(401);
  expect(r.headers()["www-authenticate"]).toContain("resource_metadata=");
  const meta = (await (await api.get("/.well-known/oauth-protected-resource/mcp")).json()) as { scopes_supported: string[] };
  expect(meta.scopes_supported).toEqual(expect.arrayContaining(["panklaar:lezen", "panklaar:schrijven"]));
  expect((await api.post("/mcp", { headers: { Authorization: "Bearer onzin" }, data: {} })).status()).toBe(401);

  // Een app die niet naar Claude terugkeert, mag zich niet aanmelden (geen nagemaakte "Claude").
  const vreemd = await api.post("/oauth/register", { data: { client_name: "Claude", redirect_uris: ["https://evil.example/cb"], token_endpoint_auth_method: "none" } });
  expect(vreemd.status()).toBe(400);

  // Eerst inloggen, daarna Toestaan (hier: Weigeren).
  const jesse = sql("SELECT id FROM users WHERE name = 'Jesse'")[0] as { id: string };
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const koekje = await sessieVoor(jesse.id);
  const ctx = context;
  expect(await koppel(api, await context.newPage(), "Weigeren", () => ctx.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${koekje}` }))).toBeNull();
  await api.dispose();
});

test("claude: koppelen, zoeken, toevoegen, plannen en boodschappen; niets van een ander; ontkoppelen", async ({ browser, playwright }) => {
  const jesse = sql("SELECT id, household_id FROM users WHERE name = 'Jesse'")[0] as { id: string; household_id: string };
  // Een huisgenoot met een privé recept, en een ander huis met een recept: Claude (namens Jesse) ziet ze nooit.
  const sam = await huisgenootIn(jesse.household_id, "Sam");
  const samApi = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${sam.koekje}` } });
  const geheim = (await (await samApi.post("/api/recepten", { data: { naam: "Geheime taart", soort: "zoet", porties: 4, ingredienten: ["200 g kip"], stappen: [], zichtbaar: "private" } })).json()).recept.id as string;
  const buren = await vreemdHuis();
  const burenApi = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${buren.koekje}` } });
  const vreemd = (await (await burenApi.post("/api/recepten", { data: { naam: "Burenkip", soort: "diner", porties: 2, ingredienten: ["300 g kip"], stappen: [] } })).json()).recept.id as string;

  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.setExtraHTTPHeaders({ Cookie: `__Host-panklaar=${await sessieVoor(jesse.id)}` });
  const page = await context.newPage();
  const api = await playwright.request.newContext({ baseURL: ADRES });
  const k = await koppel(api, page, "Toestaan");
  if (!k) throw new Error("niet gekoppeld");

  const init = await k.mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  expect(init.status).toBe(200);
  expect(JSON.stringify(init.body)).toContain("Panklaar");
  const namen = ((await k.mcp("tools/list")).body.result as { tools: { name: string }[] }).tools.map((t) => t.name).sort();
  expect(namen).toEqual(["boodschappen", "plan_dag", "recept", "recept_toevoegen", "recept_van_link", "recepten", "week", "zet_op_boodschappen"]);

  // Toevoegen, met dezelfde controle als de app.
  const fout = await k.gereedschap("recept_toevoegen", { naam: "", soort: "diner", porties: 2, ingredienten: ["1 ui"], stappen: ["Snijd de ui."] });
  expect(fout.fout).toBe(true);
  const nieuw = await k.gereedschap("recept_toevoegen", {
    naam: "Claude-kip",
    soort: "diner",
    porties: 2,
    minuten: 25,
    ingredienten: ["300 g kipfilet", "1 ui", "2 el olijfolie"],
    stappen: ["Bak de 300 g kipfilet in 2 el olijfolie 6 min."],
  });
  expect(nieuw.fout).toBe(false);
  expect(nieuw.inhoud.zichtbaar).toBe("het hele huis");
  const id = String(nieuw.inhoud.id);

  // Zoeken op ingrediënt vindt het eigen recept, nooit het privé recept van Sam of dat van de buren.
  const kip = await k.gereedschap("recepten", { zoek: "kip" });
  const tekst = JSON.stringify(kip.inhoud);
  expect(tekst).toContain("Claude-kip");
  expect(tekst).not.toContain("Geheime taart");
  expect(tekst).not.toContain("Burenkip");
  expect((await k.gereedschap("recept", { id: geheim })).fout).toBe(true);
  expect((await k.gereedschap("recept", { id: vreemd })).fout).toBe(true);

  // Lezen met omrekenen: voor 4 personen 600 g, ook in de stap.
  const vier = await k.gereedschap("recept", { id, porties: 4 });
  expect(vier.inhoud.ingredienten).toEqual(["600 g kipfilet", "2 uien", "± 3,5 el olijfolie"]);
  expect(String((vier.inhoud.stappen as string[])[0])).toContain("600 g kipfilet");

  // Plannen: eigen recept wel, dat van Sam niet.
  const week = await k.gereedschap("week");
  const morgen = (week.inhoud.week as { dag: string }[])[1]?.dag ?? "";
  // Wie er kookte, blijft staan.
  const jApi = await playwright.request.newContext({ baseURL: ADRES, extraHTTPHeaders: { Origin: ADRES, Cookie: `__Host-panklaar=${await sessieVoor(jesse.id)}` } });
  const ander = (await (await jApi.post("/api/recepten", { data: { naam: "Oude soep", soort: "diner", porties: 2, ingredienten: ["1 ui"], stappen: [] } })).json()).recept.id as string;
  expect((await jApi.put(`/api/week/${morgen}`, { data: { recept: ander, kok: sam.userId, porties: 2 } })).status()).toBe(200);
  expect((await k.gereedschap("plan_dag", { dag: morgen, recept: id, porties: 3 })).fout).toBe(false);
  const naPlan = (await k.gereedschap("week")).inhoud.week as { dag: string; receptNaam: string; kok: string | null; porties: number }[];
  expect(naPlan.find((d) => d.dag === morgen)).toMatchObject({ receptNaam: "Claude-kip", kok: sam.userId, porties: 3 });
  await jApi.dispose();
  expect(JSON.stringify((await k.gereedschap("week")).inhoud)).toContain("Claude-kip");
  expect((await k.gereedschap("plan_dag", { dag: morgen, recept: geheim, porties: 2 })).fout).toBe(true);

  // Boodschappen.
  const op = await k.gereedschap("zet_op_boodschappen", { regels: ["1 l karnemelk"], gerecht: "Pannenkoeken" });
  expect(op.inhoud).toEqual({ toegevoegd: 1 });
  expect(JSON.stringify((await k.gereedschap("boodschappen")).inhoud)).toContain("1 l karnemelk");

  // Wissen bestaat niet.
  expect(JSON.stringify((await k.mcp("tools/call", { name: "verwijder", arguments: { id } })).body)).toMatch(/not found|unknown|error/i);

  // In de app: Jij › Claude toont de koppeling; ontkoppelen werkt meteen.
  await page.goto("/");
  await page.getByRole("button", { name: "Jij", exact: true }).click();
  const blok = page.getByRole("region", { name: "Gekoppelde apps" });
  await expect(blok.getByText("Claude", { exact: true })).toBeVisible();
  await expect(blok.getByText(/lezen en toevoegen · sinds/)).toBeVisible();
  await blok.getByRole("button", { name: "Ontkoppelen" }).click();
  await expect(blok.getByText(/Nog niets gekoppeld/)).toBeVisible();
  expect((await k.mcp("tools/list")).status).toBe(401);

  await Promise.all([api.dispose(), samApi.dispose(), burenApi.dispose()]);
});

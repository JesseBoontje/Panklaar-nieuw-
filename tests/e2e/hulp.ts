import { spawnSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { randomToken, sha256Hex } from "../../worker/crypto.ts";

export const WELKOMSTCODE = "pan klaar 2026 welkom!";
export const ADRES = "http://localhost:8788";

/** Een nagebootste Face ID in Chromium, zodat de tests echt een passkey maken en gebruiken. */
export async function nepFaceId(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

/** SQL op de lokale testdatabase (alleen .e2e/, nooit bij Cloudflare). */
export function sql(opdracht: string): unknown[] {
  const r = spawnSync(
    "npx",
    ["wrangler", "d1", "execute", "DB", "--local", "--persist-to", ".e2e", "--json", "--command", opdracht],
    { encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error(`SQL mislukt: ${r.stderr}`);
  const uit = JSON.parse(r.stdout) as { results: unknown[] }[];
  return uit[0]?.results ?? [];
}

/** Maakt rechtstreeks in de testdatabase een tweede huis met één gebruiker en een sessie. Geeft het koekje terug. */
export async function vreemdHuis(): Promise<{ koekje: string; userId: string }> {
  const nu = Date.now();
  const huis = `h_${randomToken(8)}`;
  const userId = `u_${randomToken(8)}`;
  const token = randomToken(32);
  const hash = await sha256Hex(token);
  sql(
    `INSERT INTO households (id, name, created_at) VALUES ('${huis}', 'Buren', ${nu});
     INSERT INTO users (id, household_id, name, role, created_at) VALUES ('${userId}', '${huis}', 'Buurman', 'owner', ${nu});
     INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen) VALUES ('${hash}', '${userId}', ${nu}, ${nu + 86_400_000}, ${nu});`,
  );
  return { koekje: token, userId };
}

/** Een sessie voor een bestaande gebruiker, rechtstreeks in de testdatabase. Geeft het koekje terug. */
export async function sessieVoor(userId: string): Promise<string> {
  const nu = Date.now();
  const token = randomToken(32);
  const hash = await sha256Hex(token);
  sql(`INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen) VALUES ('${hash}', '${userId}', ${nu}, ${nu + 86_400_000}, ${nu});`);
  return token;
}

/** Een huisgenoot in een bestaand huis, met sessie. */
export async function huisgenootIn(huisId: string, naam: string): Promise<{ userId: string; koekje: string }> {
  const userId = `u_${randomToken(8)}`;
  sql(`INSERT INTO users (id, household_id, name, role, created_at) VALUES ('${userId}', '${huisId}', '${naam}', 'member', ${Date.now()});`);
  return { userId, koekje: await sessieVoor(userId) };
}

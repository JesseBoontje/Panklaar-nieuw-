// Maakt een koppellink voor een proeflink (de proefdatabase panklaar-preview), zodat Jesse op een nieuwe
// proeflink binnenkomt zonder opnieuw in te richten. Face ID hoort bij één webadres, dus elke proeflink
// heeft zijn eigen Face ID nodig.
//
// Gebruik: node --experimental-strip-types scripts/proef-koppellink.ts <proeflink-adres>
// Voorbeeld: node --experimental-strip-types scripts/proef-koppellink.ts https://fase-fundering-panklaar.jesseboontje-1aa.workers.dev
//
// Alleen voor de proefdatabase. Voor productie nooit zonder uitdrukkelijke vraag van Jesse.
import { spawnSync } from "node:child_process";
import { randomToken, sha256Hex } from "../worker/crypto.ts";

const adres = process.argv[2];
if (!adres || !/^https:\/\/[a-z0-9-]+-panklaar\.jesseboontje-1aa\.workers\.dev\/?$/.test(adres)) {
  console.error("Geef het adres van een proeflink, zoals https://<branch>-panklaar.jesseboontje-1aa.workers.dev");
  process.exit(1);
}

const token = randomToken(32);
const hash = await sha256Hex(token);
const nu = Date.now();
const geldig = nu + 15 * 60_000;
// De eigenaar van de proefdatabase krijgt de link.
const sql = `INSERT INTO login_links (token_hash, user_id, created_at, expires_at)
  SELECT '${hash}', id, ${nu}, ${geldig} FROM users WHERE role = 'owner' ORDER BY created_at LIMIT 1;`;

const uitkomst = spawnSync(
  "npx",
  [
    "wrangler",
    "d1",
    "execute",
    "PREVIEW_DB",
    "--remote",
    "--config",
    "wrangler.preview-migrations.jsonc",
    "--json",
    "--command",
    sql,
  ],
  { encoding: "utf-8", env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" } },
);
if (uitkomst.status !== 0) {
  console.error(uitkomst.stderr || uitkomst.stdout);
  process.exit(1);
}
const veranderd = /"changes":\s*(\d+)/.exec(uitkomst.stdout)?.[1];
if (veranderd !== "1") {
  console.error("Geen eigenaar gevonden in de proefdatabase. Richt de proeflink eerst in met de welkomstlink.");
  process.exit(1);
}
console.log(`${adres.replace(/\/$/, "")}/#koppel=${token}`);
console.log("Werkt 15 minuten en één keer.");

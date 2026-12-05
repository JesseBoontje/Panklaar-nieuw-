// --local-upstream: sinds de route panklaar.djez.app in wrangler.jsonc staat, zou wrangler dev anders dat adres als host geven (Face ID weigert dan).
// Start Panklaar lokaal voor de e2e-tests: verse lokale database in .e2e/, de app gebouwd, de Worker op poort 8788.
// Alleen lokaal; raakt geen database bij Cloudflare.
import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

export const E2E_WELKOMSTCODE = "pan klaar 2026 welkom!";
const OPSLAG = ".e2e";

function draai(cmd: string, args: string[]): void {
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

rmSync(OPSLAG, { recursive: true, force: true });
draai("npx", ["vite", "build", "--logLevel", "warn"]);
draai("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", OPSLAG]);
const server = spawn(
  "npx",
  ["wrangler", "dev", "--port", "8788", "--ip", "127.0.0.1", "--local-upstream", "localhost:8788", "--persist-to", OPSLAG, "--var", `SETUP_TOKEN:${E2E_WELKOMSTCODE}`],
  { stdio: "inherit" },
);
for (const sein of ["SIGINT", "SIGTERM"] as const) process.on(sein, () => server.kill(sein));
server.on("exit", (code) => process.exit(code ?? 0));

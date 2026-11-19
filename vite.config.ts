import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// Workers Builds geeft de commit mee; lokaal staat er "lokaal".
const versie = (process.env.WORKERS_CI_COMMIT_SHA ?? "").slice(0, 7) || "lokaal";

export default defineConfig({
  plugins: [preact()],
  define: {
    __VERSIE__: JSON.stringify(versie),
  },
  build: {
    target: "es2022",
    // Nooit iets als data:-adres in de code stoppen; de veiligheidsregels (CSP) staan dat niet toe.
    assetsInlineLimit: 0,
  },
  server: {
    // Tijdens het bouwen draait de server apart (npm start); de app praat ermee via /api.
    proxy: { "/api": "http://localhost:8787" },
  },
});

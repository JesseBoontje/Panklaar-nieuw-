import { defineConfig, devices } from "@playwright/test";

const { defaultBrowserType: _webkit, ...iphone } = devices["iPhone 15"];

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Eén voor één: de tests bouwen op dezelfde verse database voort.
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    // Een iPhone-scherm, maar in Chromium: daar kan Playwright een Face ID nabootsen.
    ...iphone,
    browserName: "chromium",
    baseURL: "http://localhost:8788",
    trace: "off",
  },
  webServer: {
    command: "node --experimental-strip-types --no-warnings scripts/e2e-server.ts",
    url: "http://localhost:8788/api/status",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

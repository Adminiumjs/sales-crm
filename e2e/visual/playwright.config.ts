/**
 * The Sales CRM's customer side (the quote page) in a real browser: every
 * state screenshotted and swept by axe with the two rules jsdom cannot run
 * (colour contrast and target size). See `quote.visual.ts` for the state
 * table and the allow-list. Kept apart from `npm run e2e` (the root config
 * takes `e2e/*.e2e.ts` on the stand) and from vitest (it never collects
 * `.visual.ts`).
 *
 *   npm run build:visual && npm run visual        compare with the baselines
 *   npm run visual:update                         write new baselines
 *
 * THE BASELINES ARE LINUX'S. They are made in Playwright's own Ubuntu image
 * (`mcr.microsoft.com/playwright:v1.62.1-noble`, the image CI's `visual` job
 * runs in), never on a Mac, whose font rendering differs. Each platform keeps
 * its own folder under `__screenshots__/`; only `linux/` is committed, so a
 * Mac run compares with baselines it made itself (`visual:update` once).
 */
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.VISUAL_PORT ?? 5779);

export default defineConfig({
  testDir: ".",
  testMatch: /\.visual\.ts$/,
  snapshotPathTemplate: "{testDir}/__screenshots__/{platform}/{arg}{ext}",
  outputDir: "../../test-results/visual",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never", outputFolder: "../../playwright-report" }]],
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.002,
      threshold: 0.2,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://127.0.0.1:${PORT}/stage/`,
    contextOptions: { reducedMotion: "reduce" },
    timezoneId: "America/New_York",
    deviceScaleFactor: 1,
    hasTouch: false,
    locale: "en-US",
    isMobile: false,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium" }],
  webServer: {
    command: `node e2e/visual/serve.mjs ${PORT}`,
    cwd: "../..",
    url: `http://127.0.0.1:${PORT}/stage/`,
    reuseExistingServer: !process.env.CI,
    timeout: 20_000,
  },
});

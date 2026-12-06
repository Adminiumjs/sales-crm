/**
 * THE SALES CRM'S CUSTOMER SIDE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists. The stand's `z-customer-page.e2e.ts` walks the quote page
 * on a real Adminium, but keeps no picture to compare with and runs no axe on
 * it. The skin seam that follows renames and moves the page's tokens and cuts
 * its chrome into slots; this run is how that change proves what it moved.
 * Every state below is screenshotted against a Linux baseline and swept by axe
 * with `color-contrast` and `target-size` ON. A change meant to show updates
 * the baselines in the same commit and says so in `DECLARED-DIFFS.md`.
 *
 * What it drives. The visual stage (`npm run build:visual`, `src/stage/`): the
 * shipped `CustomerApp` and quote page, with the server played in the page
 * (`src/stage/world.ts`), one script per state named in the address. A state
 * is then reached by pressing what a customer presses, found by role and by
 * the page's own words (`window.__stage.t`).
 *
 * Determinism. The browser's clock is pinned to the ledger's Tuesday (28 Jul
 * 2026, 10:00 in New York); every date on the page is the played server's.
 * Fonts are waited for, motion is reduced, animations and the caret are off,
 * the pointer is moved off whatever it pressed.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 * Every state at 1280 light in en-US, and the busiest again in a chosen mix
 * of dark, Arabic (ar-EG, right to left) and 390. German shots at 390 are the
 * presses that matter in law (V24): the accept step's "Angebot annehmen" and
 * "{amount} jetzt zahlen".
 *
 * The legal parts (plan 84): the seller under the header, the legal band, the
 * legal pages, "Before you accept, read" and "How your contract is made" at
 * the accept step; while the business sells to consumers in the EU the
 * withdrawal information, the legal guarantee and "Cancel a contract". The
 * surface's gate, the two built-in looks, an owner's accent held, and a
 * business's own skin package (Fernlight, `skins/fernlight/`) worn.
 *
 * On every state the kit's own checks run on the drawn page
 * (`@adminiumjs/skin-kit/testing`: every contract button outside every slot
 * with the kit's class and mark, no slot inside a rules screen's main), and a
 * test proves they refuse what they must.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG" | "de-DE";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;
const look = (theme: Theme, width: 390 | 1280, lang: Lang = "en-US"): Look => ({ theme, width, lang });

const BASE = look("light", 1280);
const DARK = look("dark", 1280);
const PHONE = look("light", 390);
const PHONE_AR = look("light", 390, "ar-EG");
const PHONE_DARK = look("dark", 390);
const PHONE_DE = look("light", 390, "de-DE");

/** The stage's "now" (`src/stage/world.ts` `NOW`): Tue 28 Jul 2026, 10:00 in New York. */
const NOW = Date.parse("2026-07-28T14:00:00Z");

interface Stage {
  t(key: string, vars?: Record<string, string | number>): string;
}

/**
 * The kit's own checks of a drawn page (`contractButtonProblems`, `rulesScreenProblems`), bundled for the browser and
 * run on the page itself: the screens' real DOM in Chromium is where they run (the app's unit suites have no DOM).
 */
const KIT_CHECKS = (async () => {
  const dist = dirname(createRequire(import.meta.url).resolve("@adminiumjs/skin-kit"));
  const out = await build({
    stdin: { contents: `export { contractButtonProblems, rulesScreenProblems } from ${JSON.stringify(join(dist, "conformance.js"))};`, resolveDir: dist, loader: "js" },
    bundle: true,
    write: false,
    format: "iife",
    globalName: "__kitChecks",
    platform: "browser",
  });
  return out.outputFiles[0]!.text;
})();

/** Fernlight (`skins/fernlight/`) as an install's config hands its skin: its folder on the page's origin, each file held to its integrity. */
function fernlightEntry(): Record<string, unknown> {
  const root = join(import.meta.dirname, "../../skins/fernlight");
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8")) as { addOn: { skin: { data: string; assets: string[] } } };
  const sri = (path: string) => `sha384-${createHash("sha384").update(readFileSync(join(root, path))).digest("base64")}`;
  const { data, assets } = manifest.addOn.skin;
  return { key: "local-fernlight-skin", version: "1.0.0", contract: "1.0", kit: "1.1", base: "/_skin/local-fernlight-skin.1.0.0/", files: Object.fromEntries(assets.map((a) => [a, sri(a)])), data: { path: data, integrity: sri(data) } };
}

/** The stage in a look, on a state's script, at one of the side's addresses (`path`: a legal page, `cancel`). */
async function open(page: Page, l: Look, state: string, extra: Record<string, string> = {}, path = "", skin = false): Promise<void> {
  await page.setViewportSize({ width: l.width, height: HEIGHT[l.width] });
  await page.emulateMedia({ colorScheme: l.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(NOW);
  if (skin) await page.addInitScript((entry) => ((window as unknown as { __stageSkin: unknown }).__stageSkin = entry), fernlightEntry());
  const q = new URLSearchParams({ state, lang: l.lang, ...extra });
  await page.goto(`./${path}?${q.toString()}`);
  await page.waitForFunction(() => (window as unknown as { __stage?: unknown }).__stage !== undefined);
  await expect(page.locator("main").first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", l.lang);
  await expect(page.locator("html")).toHaveAttribute("dir", l.lang === "ar-EG" ? "rtl" : "ltr");
}

/** The page's own words for a key, in its language, `{name}`s filled. */
async function say(page: Page, key: string, vars: Record<string, string | number> = {}): Promise<string> {
  return page.evaluate(({ key, vars }) => (window as unknown as { __stage: Stage }).__stage.t(key, vars), { key, vars });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A button pressed by its name (or the start of it), as a customer finds it. */
async function press(page: Page, key: string, vars: Record<string, string | number> = {}): Promise<void> {
  const words = await say(page, key, vars);
  const button = page.getByRole("button", { name: new RegExp(`^${escape(words)}`) }).first();
  await expect(button).toBeEnabled({ timeout: 10_000 });
  await button.click();
}

/** A button whose words carry a value (an amount), found by the words around it. */
async function pressAround(page: Page, key: string, slot: string): Promise<void> {
  const [before, after] = (await say(page, key, { [slot]: "\u0001" })).split("\u0001");
  const button = page.getByRole("button", { name: new RegExp(`^${escape(before ?? "")}.+${escape(after ?? "")}$`) }).first();
  await expect(button).toBeEnabled({ timeout: 10_000 });
  await button.click();
}

/** Text of the page's own words is on screen. */
async function shows(page: Page, key: string, vars: Record<string, string | number> = {}): Promise<void> {
  const words = await say(page, key, vars);
  const start = words.split("{")[0]!.slice(0, 40);
  await expect(page.getByText(new RegExp(escape(start))).first()).toBeVisible({ timeout: 10_000 });
}

/** Everything drawn and still: nothing loading (unless the state is a wait), fonts in, then placed and two frames painted. */
async function still(page: Page, place: "top" | "here" | "bottom" | string, busy: boolean): Promise<void> {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  if (!busy) await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 10_000 });
  await page.evaluate(
    async ({ place }) => {
      await document.fonts.ready;
      if (place === "top") window.scrollTo(0, 0);
      else if (place === "bottom") window.scrollTo(0, document.body.scrollHeight);
      else if (place !== "here") document.querySelector(place)?.scrollIntoView({ block: "center", inline: "nearest" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    },
    { place },
  );
}

// ── the moves ───────────────────────────────────────────────────────────────

/** "Accept" pressed: the name step, the name typed (or not). */
async function acceptStep(page: Page, name: string | null): Promise<void> {
  await press(page, "customer.accept");
  const field = page.getByLabel(await say(page, "customer.name.label"));
  await expect(field).toBeFocused();
  if (name !== null) await field.fill(name);
}

/** The contract press: the kit's button (`data-kit-contract`), its words the kit's own. */
async function pressContract(page: Page): Promise<void> {
  const button = page.locator("[data-kit-contract]");
  await expect(button).toHaveCount(1);
  await button.click();
}

/** The name typed and the quote accepted: the contract press. */
async function acceptNow(page: Page): Promise<void> {
  await acceptStep(page, "Priya Raman");
  await pressContract(page);
}

/** "Decline" pressed: the confirm step. */
async function declineStep(page: Page): Promise<void> {
  await press(page, "customer.decline");
  await shows(page, "customer.decline.ask", { number: "Q-1002" });
}

// ── the table ───────────────────────────────────────────────────────────────

interface State {
  name: string;
  /** The stage's script (`SCRIPTS` in `src/stage/world.ts`); the state's name when absent. */
  script?: string;
  at?: "top" | "here" | "bottom" | string;
  full?: boolean;
  looks?: Look[];
  only?: Look[];
  reach?: (page: Page) => Promise<void>;
  /** A state that waits on purpose (something stays `aria-busy`). */
  busy?: true;
  extra?: Record<string, string>;
  /** One of the side's addresses under the stage (`legal/privacy`, `cancel`). */
  path?: string;
  /** Fernlight worn. */
  skin?: true;
}

const EU = { eu: "on" };

/** "Cancel a contract" filled in and checked. */
async function cancelFilled(page: Page): Promise<void> {
  await page.getByLabel(await say(page, "customer.cancel.name")).fill("Priya Raman");
  await page.getByLabel(await say(page, "customer.cancel.ref")).fill("Q-1002");
  await page.getByLabel(await say(page, "customer.cancel.email")).fill("priya@raman.example");
  await press(page, "customer.cancel.next");
  await expect(page.getByRole("heading", { name: await say(page, "customer.cancel.checkTitle") })).toBeVisible();
}

const STATES: State[] = [
  // Opening, and a link that opens nothing
  { name: "opening", busy: true },
  { name: "gone" },
  { name: "closed", looks: [PHONE_AR] },
  { name: "missing", looks: [PHONE] },
  { name: "off" },
  { name: "unreachable", looks: [PHONE] },

  // A quote still open
  { name: "open", full: true, looks: [DARK, PHONE, PHONE_AR, PHONE_DARK, PHONE_DE] },
  { name: "open-plain" },
  { name: "ran-out", looks: [PHONE_AR] },

  // Answering it
  { name: "accept-step", script: "open", at: "bottom", looks: [DARK, PHONE, PHONE_AR, PHONE_DE], reach: (p) => acceptStep(p, "Priya Raman") },
  { name: "accept-empty", script: "open", at: "bottom", reach: async (p) => { await acceptStep(p, null); await pressContract(p); await shows(p, "customer.name.needed"); } },
  { name: "accept-refused", script: "answer-name", at: "bottom", looks: [PHONE_AR], reach: async (p) => { await acceptNow(p); await shows(p, "customer.name.refused"); } },
  { name: "accept-unreachable", script: "answer-unreachable", at: "bottom", reach: async (p) => { await acceptNow(p); await shows(p, "customer.answer.unreachable"); } },
  { name: "accept-sending", script: "answer-wait", at: "bottom", busy: true, reach: async (p) => { await acceptNow(p); await expect(p.locator('[data-kit-contract][aria-busy="true"]')).toBeVisible(); } },
  { name: "decline-step", script: "open", at: "bottom", looks: [PHONE_AR], reach: declineStep },
  { name: "accepted-now", script: "answer-accepted", at: "bottom", reach: async (p) => { await acceptNow(p); await expect(p.locator('.crm-q-state[data-tone="pos"]')).toBeVisible(); } },
  { name: "thanks-deposit", script: "answer-deposit", at: "bottom", looks: [PHONE, PHONE_AR, PHONE_DE], reach: async (p) => { await acceptNow(p); await expect(p.getByTestId("pay-thanks")).toBeVisible(); } },
  { name: "thanks-whole", script: "answer-whole", at: "bottom", reach: async (p) => { await acceptNow(p); await expect(p.getByTestId("pay-thanks")).toBeVisible(); } },
  { name: "declined-now", script: "answer-declined", at: "bottom", reach: async (p) => { await declineStep(p); await press(p, "customer.decline.confirm"); await expect(p.locator('.crm-q-state[data-tone="plain"]')).toBeVisible(); } },

  // Answered
  { name: "accepted", looks: [DARK, PHONE_AR] },
  { name: "accepted-staff" },
  { name: "declined", looks: [PHONE] },

  // Paying for it
  { name: "pay", full: true, looks: [DARK, PHONE, PHONE_AR, PHONE_DARK, PHONE_DE] },
  { name: "pay-whole", at: "bottom" },
  { name: "pay-rehearsal", looks: [PHONE] },
  { name: "pay-taking", at: "bottom", reach: async (p) => { await pressAround(p, "customer.pay.now", "amount"); await expect(p.getByTestId("pay-taking")).toBeVisible(); } },
  { name: "pay-start-failed", at: "bottom", looks: [PHONE_AR], reach: async (p) => { await pressAround(p, "customer.pay.now", "amount"); await shows(p, "customer.pay.startFailed"); } },
  { name: "pay-checking", at: "bottom", reach: async (p) => expect(p.getByTestId("pay-checking")).toBeVisible() },
  { name: "pay-confirming", at: "bottom", looks: [PHONE], reach: async (p) => expect(p.getByTestId("pay-confirming")).toBeVisible() },
  { name: "pay-unfinished", at: "bottom", looks: [PHONE_AR], reach: async (p) => expect(p.getByTestId("pay-unfinished")).toBeVisible() },
  { name: "pay-ran-out", at: "bottom", reach: async (p) => expect(p.getByTestId("pay-ran-out")).toBeVisible() },
  { name: "pay-paid", at: "bottom", looks: [PHONE, PHONE_DARK], reach: async (p) => expect(p.getByTestId("pay-rest")).toBeVisible() },
  { name: "pay-paid-whole", at: "bottom" },
  { name: "pay-refunded", at: "bottom", reach: async (p) => expect(p.getByTestId("pay-refunded")).toBeVisible() },
  { name: "pay-off", at: "bottom" },

  // An install whose business wrote nothing yet: no seller, no band.
  { name: "bare", script: "open", extra: { legal: "none" }, looks: [PHONE] },

  // The legal parts at the accept step, with the consumer parts off and on (German at 390: the law's words).
  { name: "accept-steps", script: "open", at: "bottom", looks: [PHONE_AR], reach: async (p) => { await acceptStep(p, "Priya Raman"); await p.locator('[data-legal="contract-steps"] summary').click(); } },
  { name: "accept-eu", script: "open", at: "bottom", extra: EU, looks: [PHONE, PHONE_DE], reach: async (p) => { await acceptStep(p, "Priya Raman"); await p.locator('[data-legal="guarantee"] summary').click(); } },
  { name: "accept-spec", script: "open-spec", at: "bottom", extra: EU, looks: [PHONE_DE], reach: async (p) => { await acceptStep(p, "Priya Raman"); await expect(p.locator('[data-legal="no-withdrawal"]')).toBeVisible(); } },
  { name: "open-eu", script: "open", full: true, extra: EU, looks: [PHONE_AR] },

  // The legal pages and "Cancel a contract".
  { name: "legal-notice", script: "open", path: "legal/legal-notice", full: true, looks: [DARK, PHONE_AR] },
  { name: "privacy", script: "open", path: "legal/privacy", full: true },
  { name: "terms", script: "open", path: "legal/terms", full: true, looks: [PHONE_DE] },
  { name: "withdrawal", script: "open", path: "legal/withdrawal", full: true, extra: EU, looks: [PHONE_DE, PHONE_AR] },
  { name: "legal-unwritten", script: "open", path: "legal/terms", extra: { legal: "none" } },
  { name: "not-found", script: "open", path: "legal/withdrawal", looks: [PHONE_AR] },
  { name: "cancel", script: "open", path: "cancel", extra: EU, looks: [PHONE, PHONE_DE] },
  { name: "cancel-errors", script: "open", path: "cancel", extra: EU, reach: async (p) => { await press(p, "customer.cancel.next"); await shows(p, "customer.cancel.missing"); } },
  { name: "cancel-check", script: "open", path: "cancel", extra: EU, looks: [PHONE_AR, PHONE_DE], reach: cancelFilled },
  { name: "cancel-done", script: "open", path: "cancel", extra: EU, looks: [PHONE], reach: async (p) => { await cancelFilled(p); await press(p, "customer.cancel.checkTitle").catch(() => undefined); const confirm = p.locator(".crm-q-actions .crm-q-btn[data-tone=accent]"); await confirm.click(); await expect(p.getByRole("heading", { name: await say(p, "customer.cancel.doneTitle") })).toBeVisible(); } },

  // The surface's gate: closed, or for signed-in or invited customers only.
  { name: "gated-closed", script: "open", extra: { gate: "closed" }, looks: [PHONE_AR] },
  { name: "gated-invited", script: "open", extra: { gate: "not-member" } },

  // The language host.
  { name: "language-menu", script: "open", at: "here", looks: [PHONE_AR], reach: async (p) => { await press(p, "customer.language"); await expect(p.getByRole("menu")).toBeVisible(); } },

  // The two built-in looks (tokens only), and an owner's accent held over the app's own.
  ...(["editorial", "ledger"] as const).flatMap((lk): State[] => [
    { name: `${lk}-open`, script: "open", full: true, extra: { look: lk }, looks: [DARK, PHONE] },
    { name: `${lk}-accept`, script: "open", at: "bottom", extra: { look: lk }, looks: [DARK, PHONE_DE], reach: (p) => acceptStep(p, "Priya Raman") },
    { name: `${lk}-pay`, script: "pay", at: "bottom", extra: { look: lk }, looks: [PHONE_AR] },
    { name: `${lk}-withdrawal`, script: "open", path: "legal/withdrawal", extra: { look: lk, ...EU } },
  ]),
  { name: "accent", script: "pay", at: "bottom", extra: { accent: "#0b5d3b", accentDark: "#7fd6a8" }, looks: [DARK, PHONE] },
  // The staff side's unsaved look, in a preview tab: "Preview: not live".
  { name: "preview", script: "open", extra: { preview: "on" }, looks: [PHONE_DE] },

  // A business's own skin package (Fernlight) worn: it draws the header and the footer, never the main.
  { name: "skin-open", script: "open", skin: true, full: true, looks: [DARK, PHONE, PHONE_AR] },
  { name: "skin-accept", script: "open", skin: true, at: "bottom", looks: [PHONE_DE], reach: (p) => acceptStep(p, "Priya Raman") },
  { name: "skin-pay", script: "pay", skin: true, at: "bottom" },
  { name: "skin-withdrawal", script: "open", skin: true, path: "legal/withdrawal", extra: EU, looks: [PHONE] },
];

const label = (l: Look) => `${l.theme}-${l.width}-${l.lang}`;

/** What axe may report and why. Empty: every state passes the full WCAG 2.2 AA set. */
const ALLOWED: Record<string, string> = {};

for (const state of STATES) {
  const looks = state.only ?? [BASE, ...(state.looks ?? [])];
  for (const l of looks) {
    test(`${state.name} — ${label(l)}`, async ({ page }) => {
      await open(page, l, state.script ?? state.name, state.extra, state.path, state.skin === true);
      if (state.skin === true) await expect(page.locator('[data-slot="header"] .sk-wrap, [data-slot="header"] [class*="wrap"]').first()).toBeVisible();
      await state.reach?.(page);
      await still(page, state.at ?? "top", state.busy === true);
      await expect(page).toHaveScreenshot(`${state.name}--${label(l)}.png`, { fullPage: state.full === true });
      // The frame only: no slot inside a screen's main, no legal part inside a slot (the seller and the band are the page's).
      expect(await page.locator("main [data-slot]").count(), "a slot inside a screen's main").toBe(0);
      expect(await page.locator("[data-legal] [data-slot], [data-slot] [data-legal], [data-slot] [data-kit-band]").count(), "a legal part inside a slot").toBe(0);
      await page.addScriptTag({ content: await KIT_CHECKS });
      const kitProblems = await page.evaluate(() => {
        const k = (window as unknown as { __kitChecks: { contractButtonProblems(r: ParentNode): string[]; rulesScreenProblems(r: ParentNode): string[] } }).__kitChecks;
        return { contract: k.contractButtonProblems(document), rules: k.rulesScreenProblems(document) };
      });
      expect(kitProblems).toEqual({ contract: [], rules: [] });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const found = axe.violations.filter((v) => ALLOWED[v.id] === undefined);
      expect(found.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      expect(axe.passes.length).toBeGreaterThan(0);
    });
  }
}

// The kit's checks refuse what the lock does not cover: a contract button moved inside a slot, or one carrying a
// skin's class. Proved on the accept step's own press, changed in place after it is drawn (no shot).
test("the kit's checks refuse a contract button inside a slot or carrying a skin class", async ({ page }) => {
  await open(page, BASE, "open");
  await acceptStep(page, "Priya Raman");
  await page.addScriptTag({ content: await KIT_CHECKS });
  const problems = await page.evaluate(() => {
    const k = (window as unknown as { __kitChecks: { contractButtonProblems(r: ParentNode): string[] } }).__kitChecks;
    const press = document.querySelector("[data-kit-contract]")!;
    const before = k.contractButtonProblems(document);
    press.classList.add("sk-btn");
    const skinClass = k.contractButtonProblems(document);
    press.classList.remove("sk-btn");
    document.querySelector("[data-slot]")!.appendChild(press);
    const inSlot = k.contractButtonProblems(document);
    return { before, skinClass: skinClass.length, inSlot: inSlot.length };
  });
  expect(problems.before).toEqual([]);
  expect(problems.skinClass).toBeGreaterThan(0);
  expect(problems.inSlot).toBeGreaterThan(0);
});

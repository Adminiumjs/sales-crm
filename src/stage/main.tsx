/**
 * THE VISUAL STAGE: the customer's side, drawn as it ships, against a played
 * server (`world.ts`). Built by `npm run build:visual` into `dist-visual/` and
 * shot by `e2e/visual/quote.visual.ts`; never part of a release build
 * (`src/main.tsx` does not import it).
 *
 * The address says what to draw: `?state=` (a key of `SCRIPTS`), `lang=` (one
 * of the app's eight locales). The theme is the browser's own (the page
 * follows the device), so the spec sets it with `emulateMedia`.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "../styles/tokens.css";
import "../styles/base.css";

import CustomerApp, { type Opening } from "../customer/CustomerApp.tsx";
import { DEFAULT_LOCALE, isLocaleTag } from "../i18n/locales.ts";
import { MESSAGES, type MessageKey } from "../i18n/messages/index.ts";
import { mountKey } from "../lib/mountKey.ts";
import { GATE } from "../customer/site.ts";
import { bootSkin } from "../skin/kit.tsx";
import { showPreview } from "../customer/lookPreview.ts";
import { stageLink, stageSite } from "./world.ts";

const params = new URLSearchParams(window.location.search);
const lang = params.get("lang");
// The page reads its language once, as it starts: the stage writes it where the page looks first.
if (isLocaleTag(lang)) window.localStorage.setItem(mountKey("sales-crm-locale"), lang);

/** The page's own words for a key in the stage's language, `{name}`s filled: how the spec finds what to press. */
const locale = isLocaleTag(lang) ? lang : DEFAULT_LOCALE;
(window as unknown as { __stage: unknown }).__stage = {
  t: (key: MessageKey, vars: Record<string, string | number> = {}): string =>
    (MESSAGES[locale][key] ?? MESSAGES[DEFAULT_LOCALE][key] ?? key).replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole)),
};

const { link, returning } = stageLink(params.get("state") ?? "open");
const opening: Opening = { link, paying: { returning, leave: () => undefined } };
const open = (): Promise<Opening> => Promise.resolve(opening);
const site = stageSite(params);
const gate = params.get("gate");
if (gate === "closed" || gate === "sign-in" || gate === "not-member") GATE.set(gate);
/** A skin package the spec hands the stage (`window.__stageSkin`, the config's `skin` entry), worn before the first paint. */
const skin = (window as unknown as { __stageSkin?: unknown }).__stageSkin;
// `preview=on`: the staff side's unsaved look, as a preview tab draws it (Ledger, a line, the owner's accent).
if (params.get("preview") === "on") showPreview({ look: "ledger", tagline: "Fitted offices since 1998", accent: "#7a3b12", accent_dark: "#f0b07a" });
const readSite = async () => {
  if (skin !== undefined) await bootSkin(skin);
  return { ...site, skin };
};

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root");
createRoot(container).render(
  <StrictMode>
    <CustomerApp open={open} site={readSite} />
  </StrictMode>,
);

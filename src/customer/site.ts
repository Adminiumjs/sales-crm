/**
 * THE SIDE AROUND THE QUOTE: what every customer page reads once, before the
 * first paint, through the side's own key (never the quote's: a legal page or
 * "Cancel a contract" opened with no code draws the same frame).
 *
 *  - the business's look and switch (the settings' public read, on every
 *    customer surface): the line under its name, its logo, its accent per
 *    theme, the built-in look, and whether the consumer parts show (`eu_on`,
 *    off until the owner says yes);
 *  - its legal texts as Adminium keeps them for this install (0.3.86+): the
 *    newest published version, the texts by kind, and the business they name
 *    (the seller the page shows outside every slot, W6);
 *  - the door behind "Cancel a contract", where the install's config has it;
 *  - the surface's gate (the engine's module, 0.3.91): closed, or for
 *    signed-in or invited customers only. Nobody signs in here, so behind any
 *    gate the page says so; the legal pages and "Cancel a contract" stay open.
 *  - a look the config names for this page load (`look`, a preview or
 *    throwaway server's, plan 86 K2): the app's own or a built-in one, worn
 *    over the saved choice and kept nowhere; an id the page does not offer is
 *    passed over.
 *
 * An install on an older version of the app serves none of these: the page
 * then draws as it always did (no band, no seller, no consumer parts).
 */
import { createPublicClient, type PublicLegalIdentity } from "@adminiumjs/public-client";
import { createGate, gateOfSurface, readSurfaceConfig, surfaceOf, type Gate } from "@adminiumjs/public-client/gate";
import { useSyncExternalStore } from "react";

import { resolveSurfaceConfig } from "../publicConfig.ts";
import { configBase } from "../staffConnection.ts";
import { servedLookOf, type ServedLook } from "./looks.ts";

export type LegalKind = "legal_notice" | "privacy" | "terms" | "withdrawal_info";

/** The install's legal texts as its customers read them; nothing while none is published. */
export interface LegalTexts {
  version: number | null;
  texts: Partial<Record<LegalKind, string>>;
  identity: PublicLegalIdentity | null;
}
export const NO_LEGAL: LegalTexts = { version: null, texts: {}, identity: null };

/** What the settings' public read gives the page. */
export interface SiteSettings {
  tagline: string | null;
  logo: string | null;
  accent: string | null;
  accent_dark: string | null;
  look: string | null;
  /** The consumer parts show (the owner's "Sells to consumers in the EU", worked out by Adminium). */
  euOn: boolean;
}
export const NO_SETTINGS: SiteSettings = { tagline: null, logo: null, accent: null, accent_dark: null, look: null, euOn: false };

/** What "Cancel a contract" sends, as typed, and what Adminium answers. */
export interface WithdrawalForm {
  name: string;
  order_ref: string;
  scope: "all" | "some";
  which: string | null;
  email: string;
  language: string;
}
export interface WithdrawalReceipt {
  number: string | null;
  received_at: string | null;
}

/** A refusal from Adminium, by its code. */
export class SiteError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export interface Site {
  settings: SiteSettings;
  legal: LegalTexts;
  /** The install takes the legal texts version with a quote's answer (its config names the quote's column). */
  takesVersion: boolean;
  /** "Cancel a contract", where the install's config has the door; null where it has none. */
  withdraw: ((form: WithdrawalForm) => Promise<WithdrawalReceipt>) | null;
  /** The legal texts as published now (after Adminium said the version moved). */
  reread: () => Promise<LegalTexts>;
  /** The install's own skin package as its config hands it (`skin`), for the kit's start-up; none for most. */
  skin: unknown;
  /**
   * A look the config names for this page load (`look`, a preview or throwaway server's, plan 86 K2): worn over the
   * saved choice, kept nowhere; a preview tab's unsaved look and a skin package still win. Absent: the saved choice.
   */
  look?: ServedLook;
}

export const EMPTY_SITE: Site = { settings: NO_SETTINGS, legal: NO_LEGAL, takesVersion: false, withdraw: null, reread: () => Promise.resolve(NO_LEGAL), skin: undefined };

// ── the gate ────────────────────────────────────────────────────────────────

export const GATE = createGate();
export const useGate = (): Gate | null => useSyncExternalStore(GATE.subscribe, GATE.now, () => null);

// ── reading it ──────────────────────────────────────────────────────────────

type Row = Record<string, unknown>;
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const on = (value: unknown): boolean => value !== null && value !== undefined && value !== "" && value !== 0 && value !== "0" && value !== false;

export function settingsOf(row: Row | null | undefined): SiteSettings {
  if (row === null || row === undefined) return NO_SETTINGS;
  return { tagline: text(row["tagline"]), logo: text(row["logo"]), accent: text(row["accent"]), accent_dark: text(row["accent_dark"]), look: text(row["look"]), euOn: on(row["eu_on"]) };
}

export function legalOf(served: { version?: unknown; texts?: unknown; identity?: unknown } | null | undefined): LegalTexts {
  if (served === null || served === undefined) return NO_LEGAL;
  const texts: Partial<Record<LegalKind, string>> = {};
  const raw = (served.texts ?? {}) as Partial<Record<LegalKind, { body?: unknown }>>;
  for (const kind of ["legal_notice", "privacy", "terms", "withdrawal_info"] as const) {
    const body = text(raw[kind]?.body);
    if (body !== null) texts[kind] = body;
  }
  const version = typeof served.version === "number" ? served.version : null;
  const identity = served.identity !== null && typeof served.identity === "object" ? (served.identity as PublicLegalIdentity) : null;
  return { version, texts, identity };
}

/** The ref a table goes by on this install: its real name, or that name with a suffix. */
const refOf = (refs: Record<string, unknown>, real: string): string | null => Object.keys(refs).find((ref) => ref === real || ref.startsWith(`${real}_`)) ?? null;

/** The side as Adminium serves it to this install's customers; the empty side where it serves none. Never throws. */
export async function loadSite(): Promise<Site> {
  const base = configBase(import.meta.env.BASE_URL, window.location.pathname);
  const served = await readSurfaceConfig(`${base}surface-config.json`).catch(() => null);
  if (served === "closed") {
    GATE.set("closed");
    return EMPTY_SITE;
  }
  GATE.set(gateOfSurface(surfaceOf(served?.["surface"])));
  const skin = served?.["skin"];
  // A preview or throwaway server's look for this page load (plan 86 K2): one the page offers, or none; kept nowhere.
  const look = servedLookOf(served?.["look"]);
  const passed = { skin, ...(look === null ? {} : { look }) };
  const config = await resolveSurfaceConfig().catch(() => null);
  if (config === null) return { ...EMPTY_SITE, ...passed };
  const client = createPublicClient({ baseUrl: config.baseUrl, publishableKey: config.publishableKey, onSurfaceRefused: GATE.refused });
  if (client === null) return { ...EMPTY_SITE, ...passed };
  const tables = config.tables ?? {};
  try {
    const own = await client.config();
    const refs = own.refs as Record<string, unknown>;
    const settingsRef = refOf(refs, tables["settings"] ?? "settings");
    const withdrawRef = refOf(refs, tables["withdrawals"] ?? "withdrawals");
    const [settings, legal] = await Promise.all([
      settingsRef === null ? Promise.resolve(null) : client.list(settingsRef, { limit: 1 }).then((page) => page.data[0] ?? null).catch(() => null),
      own.legal === undefined ? Promise.resolve(null) : client.legal().catch(() => null),
    ]);
    const reread = async (): Promise<LegalTexts> => legalOf(await client.legal().catch(() => null));
    const withdraw =
      withdrawRef === null
        ? null
        : async (form: WithdrawalForm): Promise<WithdrawalReceipt> => {
            try {
              const row = (await client.create<Row>(withdrawRef, { ...form })) ?? {};
              return { number: text(row["number"]), received_at: text(row["received_at"]) };
            } catch (error) {
              const code = (error as { code?: unknown } | null)?.code;
              throw new SiteError(typeof code === "string" ? code : "UNREACHABLE", String((error as Error | null)?.message ?? error));
            }
          };
    // The quote's own key says whether it takes the version (`quoteLink` reads that config); the side's says the texts are kept.
    return { settings: settingsOf(settings as Row | null), legal: legalOf(legal), takesVersion: own.legal !== undefined, withdraw, reread, ...passed };
  } catch {
    return { ...EMPTY_SITE, ...passed };
  }
}

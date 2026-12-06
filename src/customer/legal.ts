/**
 * The business's legal parts on the quote page (product research, not legal advice).
 *
 *   - THE TEXTS are the business's own, kept by Adminium for this install (0.3.86+): its legal notice, privacy notice
 *     and terms, and its withdrawal information, each drawn through legal-kit's small Markdown as text, never as HTML
 *     (`LegalPage.tsx`). The legal notice adds the business as Adminium serves it.
 *   - WHILE THE BUSINESS SELLS TO CONSUMERS IN THE EU (its settings' `eu_on`, off until it says so, Q11): the
 *     withdrawal information with the EU's model form, the legal guarantee, and "Cancel a contract". The page follows
 *     the switch, never a company's mark (CD38).
 *   - THE BAND, after the footer on every customer screen and never in a slot, links the pages the business has
 *     written, and the two consumer pages while they show. Nothing to link: no band at all.
 */
import { LOCALES as KIT_LOCALES, parse, type Block, type Locale } from "@adminiumjs/legal-kit";
import { labels } from "@adminiumjs/legal-kit/manifest";

import type { LegalPage } from "./route.ts";
import type { LegalKind, LegalTexts, SiteSettings } from "./site.ts";

/** The kind of text each page shows. */
export const KIND_OF: Record<LegalPage, LegalKind> = { "legal-notice": "legal_notice", privacy: "privacy", terms: "terms", withdrawal: "withdrawal_info" };

/** The page's language as the kit knows it (one of the eight; else US English). */
export const kitLocale = (locale: string): Locale => ((KIT_LOCALES as readonly string[]).includes(locale) ? locale : "en-US") as Locale;

const LABEL_OF = { "legal-notice": "legalNotice", privacy: "privacy", terms: "terms", withdrawal: "withdrawalInfo" } as const;

/** A page's name, in the reader's language: Adminium's Studio words (the legal kit's). */
export function pageName(page: LegalPage, locale: string): string {
  const words = labels(LABEL_OF[page]);
  return words[kitLocale(locale)] ?? words["en-US"];
}

/** Whether the business wrote (or Adminium serves) the text a page shows. */
export const written = (legal: LegalTexts, page: LegalPage): boolean => (legal.texts[KIND_OF[page]] ?? "").trim() !== "";

/** Whether a page is shown at all: the withdrawal information only while the consumer parts show. */
export const shown = (settings: SiteSettings, page: LegalPage): boolean => page !== "withdrawal" || settings.euOn;

/** One link of the band: a legal page, or "Cancel a contract". */
export interface BandLink {
  to: LegalPage | "cancel";
  label: string;
}

/**
 * The band's links, in its order: each written page; then, while the consumer parts show, the withdrawal information
 * (written or not: the model form is always there) and, where the install's config has the door, "Cancel a contract".
 */
export function bandLinks(settings: SiteSettings, legal: LegalTexts, cancelOpen: boolean, cancelLabel: string, locale: string): BandLink[] {
  const out: BandLink[] = (["legal-notice", "privacy", "terms"] as const).filter((page) => written(legal, page)).map((page) => ({ to: page, label: pageName(page, locale) }));
  if (settings.euOn) {
    out.push({ to: "withdrawal", label: pageName("withdrawal", locale) });
    if (cancelOpen) out.push({ to: "cancel", label: cancelLabel });
  }
  return out;
}

/** A text the business wrote, as blocks; empty for none. */
export const blocksOf = (text: string | undefined): Block[] => parse(text ?? "");

/** The business as one line: its name, address, e-mail and phone, each when it has one. */
export function traderLine(identity: LegalTexts["identity"]): string {
  if (identity === null) return "";
  return [identity.name, identity.address, identity.email, identity.phone].filter((part): part is string => typeof part === "string" && part.trim() !== "").join(", ");
}

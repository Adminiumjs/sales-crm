/**
 * The side around the quote (`site.ts`), as React reads it: one value for the
 * page, read once before the first paint, its legal texts read again when
 * Adminium says the version moved.
 */
import { createContext, useContext } from "react";

import { EMPTY_SITE, type LegalTexts, type Site } from "./site.ts";

export interface SiteValue {
  site: Site;
  /** Put the legal texts as published now in place of the ones the page showed. */
  setLegal: (legal: LegalTexts) => void;
}

export const SiteContext = createContext<SiteValue>({ site: EMPTY_SITE, setLegal: () => undefined });

export const useSite = (): Site => useContext(SiteContext).site;
export const useSiteValue = (): SiteValue => useContext(SiteContext);

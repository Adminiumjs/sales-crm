/**
 * The slots' props, built from what the side already reads (`../customer/site.ts`): the business as its legal texts
 * name it, its look's line and logo, and the legal pages written. Nothing here reads a row a slot is not given.
 */
import { kitSetIn, WITHDRAWAL_BUTTONS } from "@adminiumjs/legal-kit";

import { appName } from "../i18n/ambient.ts";
import { useI18n } from "../i18n/index.tsx";
import { bandLinks, type BandLink } from "../customer/legal.ts";
import { previewed, usePreview } from "../customer/lookPreview.ts";
import { useSite } from "../customer/siteContext.tsx";
import type { Brand, SlotInput, Target } from "./props.ts";

/** The logo as a picture: an `https:` or `data:image/` address the settings hold, else none. */
const pictureOf = (logo: string | null) => (logo !== null && /^(https:|data:image\/)/.test(logo) ? { url: logo, alt: "" } : null);

export function useBrand(): Brand {
  const site = useSite();
  const settings = previewed(site.settings, usePreview());
  // The business its legal texts name (Studio, else the settings' business name), else the install's own name.
  const name = (site.legal.identity?.name ?? appName() ?? "").trim();
  return { name, mark: Array.from(name)[0]?.toUpperCase() ?? "", logo: pictureOf(settings.logo), tagline: settings.tagline };
}

/** The year where the business is, by the page's clock. */
const yearNow = (): number => new Date().getFullYear();

export function useFooter(): SlotInput<"footer"> {
  const { t, number } = useI18n();
  const brand = useBrand();
  const site = useSite();
  const identity = site.legal.identity;
  const contact: Target[] = [];
  if (identity?.email != null && identity.email !== "") contact.push({ to: `mailto:${identity.email}`, label: identity.email });
  if (identity?.phone != null && identity.phone !== "") contact.push({ to: `tel:${identity.phone.replace(/[^\d+]/g, "")}`, label: identity.phone });
  // The legal pages written, read-only: the band after the footer always draws them too.
  const legal = useBandLinks().map((l) => ({ to: l.to, label: l.label }));
  const line = brand.name === "" ? null : t("customer.footer.line", { year: number(yearNow(), { useGrouping: false }), name: brand.name });
  return { brand, line, lines: [], contact, legal };
}

/** The band's links (and the footer's read-only `legal`): the pages written, and the consumer pages while they show. */
export function useBandLinks(): BandLink[] {
  const { locale, legal } = useI18n();
  const site = useSite();
  // "Cancel a contract" in the kit's locked words (§ 356a BGB); in a language the server added, the words written there.
  return bandLinks(site.settings, site.legal, site.withdraw !== null, kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", locale, legal).start, locale);
}

/** The owner's one line above the header: none until the business's look gives it one. */
export function useAnnouncement(): SlotInput<"announcement"> | null {
  return null;
}

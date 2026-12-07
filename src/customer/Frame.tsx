/**
 * THE FRAME OF EVERY CUSTOMER SCREEN: the owner's one line (none yet), the
 * header (a slot), the seller (the page's own, W6), the screen's main, the
 * footer (a slot) and the legal band (the page's own).
 *
 * The seller is the business as its legal texts name it (its name and
 * address: Studio's, else the settings' business), drawn right under the
 * header and outside every slot, so no skin can leave it out. Nothing to name
 * (an install on an older version of the app, a business that named none):
 * nothing drawn, as before.
 *
 * The band links the legal pages the business has written and, while it sells
 * to consumers in the EU, the withdrawal information and "Cancel a contract".
 */
import { useEffect, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { useAnnouncement, useBandLinks, useBrand, useFooter } from "../skin/build.ts";
import { OwnSkin, SKIN } from "../skin/kit.tsx";
import { follow, hrefOf } from "../skin/routes.ts";
import { Slot } from "../skin/slot.tsx";
import { Eye } from "lucide-react";

import { wearBrand } from "./brand.ts";
import { askMakeLive, closePreview, lookWorn, previewed, usePreview } from "./lookPreview.ts";
import { useRoute } from "./route.ts";
import { useSite } from "./siteContext.tsx";

/** The seller, as the business's legal texts name it. */
function Seller(): ReactNode {
  const { t } = useI18n();
  const identity = useSite().legal.identity;
  const name = identity?.name?.trim() ?? "";
  const address = identity?.address?.trim() ?? "";
  if (name === "" && address === "") return null;
  return (
    <address className="crm-seller" data-legal="seller" aria-label={t("customer.seller")}>
      {name === "" ? null : (
        <b>
          <bdi>{name}</bdi>
        </b>
      )}
      {address === "" ? null : (
        <span>
          <bdi>{address}</bdi>
        </span>
      )}
    </address>
  );
}

/** The legal band: after the footer, outside every slot. */
function LegalBand(): ReactNode {
  const { t } = useI18n();
  const links = useBandLinks();
  const route = useRoute();
  if (links.length === 0) return null;
  return (
    <nav className="crm-band" aria-label={t("customer.legal.band")} data-kit-band="" data-legal-band="">
      <ul>
        {links.map((l) => {
          const current = (l.to === "cancel" && route.view === "cancel") || (route.view === "legal" && route.page === l.to);
          return (
            <li key={l.to}>
              <a
                href={hrefOf(l.to)}
                {...(current ? { "aria-current": "page" as const } : {})}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  follow(l.to);
                }}
              >
                {l.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** "Preview: not live": the staff side's unsaved look, in this tab only, with "Make it live" and "Close preview". */
function PreviewBand(): ReactNode {
  const { t } = useI18n();
  const shown = usePreview();
  if (shown === null) return null;
  const said = shown.state === "live" ? t("customer.preview.live") : shown.state === "failed" ? t("customer.preview.failed") : shown.state === "saving" ? t("customer.preview.saving") : null;
  return (
    <div className="crm-preview" role="status" data-preview={shown.state}>
      <Eye size={15} aria-hidden="true" />
      <span className="crm-preview-line">{t("customer.preview.band")}</span>
      {said === null ? null : <span className="crm-preview-said">{said}</span>}
      <span className="crm-preview-acts">
        {shown.state === "live" ? null : (
          <button type="button" className="crm-q-btn" data-tone="accent" onClick={askMakeLive} aria-busy={shown.state === "saving"}>
            {t("customer.preview.makeLive")}
          </button>
        )}
        <button type="button" className="crm-q-btn" onClick={closePreview}>
          {t("customer.preview.close")}
        </button>
      </span>
    </div>
  );
}

/** One customer screen in its frame. `screen` is its name in the skin contract. */
export function Frame({ screen, children }: { screen: string; children: ReactNode }): ReactNode {
  const { locale } = useI18n();
  const brand = useBrand();
  const footer = useFooter();
  const announcement = useAnnouncement();
  const site = useSite();
  const shown = usePreview();
  const settings = previewed(site.settings, shown);
  // A business's own skin package, when one is worn, is the look instead (the kit's start-up wears it); else a preview
  // tab's unsaved look, the served config's for this page load, or the saved one (`lookWorn`).
  const look = SKIN.getState().skin === null ? lookWorn(site.settings, shown, site.look ?? null) : null;
  // The look it picked (tokens only) and its accent held to AA over that look, while the customer side is drawn.
  useEffect(() => wearBrand(look, { accent: settings.accent, accent_dark: settings.accent_dark }), [look, settings.accent, settings.accent_dark]);
  return (
    <OwnSkin view={screen} language={locale}>
      <div className="crm-site">
        <PreviewBand />
        {announcement === null ? null : <Slot id="announcement" props={announcement} />}
        <Slot id="header" props={{ brand }} />
        <Seller />
        <main id="main" className="crm-q" data-kit-rules-main="">
          {children}
        </main>
        <Slot id="footer" props={footer} />
        <LegalBand />
      </div>
    </OwnSkin>
  );
}

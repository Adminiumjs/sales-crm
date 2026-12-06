/**
 * The press that accepts a quote: the kit's contract button.
 *
 * Accepting the quote on this page is the customer's acceptance of the
 * business's offer, and with it the duty to pay the quote's total, so the
 * press is drawn as the kit's locked button (its words always on, whoever the
 * customer is, Q18): the kit's own words for accepting a quote ("Accept and
 * pay" / "Angebot zahlungspflichtig annehmen", never the amount; the total
 * stands above it), in the app's own face, in the accent in force, outside
 * every skin's reach. "Accept", which only opens the name step, and Decline
 * stay the page's own buttons; so does "Pay {amount} now" once the quote is
 * accepted: the contract was made by the accept, and paying a deposit or the
 * whole forms nothing new.
 *
 * Never natively disabled: while the answer is on its way it is `aria-busy`.
 */
import { buttonWords, contractSteps, GUARANTEE, NO_WITHDRAWAL } from "@adminiumjs/legal-kit";
import { ContractButton } from "@adminiumjs/skin-kit/react";
import { Check, LoaderCircle } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { isLocaleTag, LOCALE_TAGS } from "../i18n/locales.ts";
import type { CustomerQuote } from "./data.ts";
import { kitLocale, pageName, written } from "./legal.ts";
import { LegalBlocks } from "./LegalPage.tsx";
import type { LegalPage } from "./route.ts";
import { hrefOf } from "./route.ts";
import { useSite } from "./siteContext.tsx";

/** The kit's words for accepting a quote, in the page's language (English where the kit has none). */
export function acceptWords(locale: string): string {
  return buttonWords("acceptQuote", isLocaleTag(locale) ? locale : "en-US");
}

export function AcceptButton({ busy }: { busy: boolean }): ReactNode {
  const { locale } = useI18n();
  return (
    <ContractButton type="submit" className="crm-q-contract" busy={busy} icon={busy ? <LoaderCircle size={15} aria-hidden="true" className="crm-q-spin" /> : <Check size={15} aria-hidden="true" />}>
      {acceptWords(locale)}
    </ContractButton>
  );
}

/**
 * What the accept step says before the press (product research, not legal advice):
 *  - "Before you accept, read": the terms and the privacy notice the business wrote, and while it sells to consumers
 *    in the EU its withdrawal information, each opening in a new tab so the name typed stays;
 *  - while the consumer parts show and the quote is made to the customer's specification, the kit's line that no
 *    right of withdrawal applies; and the legal guarantee, folded;
 *  - "How your contract is made" (the kit's `contractSteps`, Art. 246c EGBGB), folded: for every customer.
 */
export function BeforeYouAccept({ quote }: { quote: CustomerQuote }): ReactNode {
  const { t, locale } = useI18n();
  const site = useSite();
  const kit = kitLocale(locale);
  const eu = site.settings.euOn;
  const pages: LegalPage[] = (["terms", "privacy"] as const).filter((page) => written(site.legal, page));
  if (eu && !quote.madeToSpec) pages.push("withdrawal");
  const steps = contractSteps("acceptQuote", kit, { email: true, stored: true, languages: LOCALE_TAGS });
  const guarantee = GUARANTEE[kit];
  return (
    <div className="crm-q-law" data-legal="before-accept">
      {pages.length === 0 ? null : (
        <p className="crm-q-read">
          <span>{t("customer.readFirst")} </span>
          {pages.map((page, i) => (
            <Fragment key={page}>
              {i === 0 ? null : <span aria-hidden="true"> · </span>}
              <a href={hrefOf({ view: "legal", page })} target="_blank" rel="noopener">
                {pageName(page, locale)}
              </a>
            </Fragment>
          ))}
        </p>
      )}
      {eu && quote.madeToSpec ? (
        <p className="crm-q-nowd" data-legal="no-withdrawal">
          {NO_WITHDRAWAL[kit].madeToDesign}
        </p>
      ) : null}
      {eu ? (
        <details className="crm-q-fold" data-legal="guarantee">
          <summary>{guarantee.title}</summary>
          {guarantee.paras.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </details>
      ) : null}
      <details className="crm-q-fold" data-legal="contract-steps">
        <summary>{steps.title}</summary>
        <LegalBlocks blocks={steps.blocks} />
      </details>
    </div>
  );
}

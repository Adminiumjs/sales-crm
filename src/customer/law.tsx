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
import { buttonWords } from "@adminiumjs/legal-kit";
import { ContractButton } from "@adminiumjs/skin-kit/react";
import { Check, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { isLocaleTag } from "../i18n/locales.ts";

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

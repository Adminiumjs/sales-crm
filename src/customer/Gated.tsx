/**
 * Behind the surface's gate (the engine's gate module, 0.3.91): the owner closed this customer surface, or opened it
 * to signed-in or invited customers only. Nobody signs in on the quote page, so every gate reads as one screen that
 * says so and how to reach the business; the legal pages and "Cancel a contract" stay open behind it.
 */
import type { Gate } from "@adminiumjs/public-client/gate";
import type { ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { useSite } from "./siteContext.tsx";

export function Gated({ gate }: { gate: Gate }): ReactNode {
  const { t } = useI18n();
  const identity = useSite().legal.identity;
  const phone = identity?.phone?.trim() ?? "";
  const email = identity?.email?.trim() ?? "";
  return (
    <section className="crm-q-card crm-q-plain" data-screen="gated" data-gate={gate}>
      <h1>{gate === "closed" ? t("customer.gated.closed") : t("customer.gated.invited")}</h1>
      <p>{t("customer.gated.body")}</p>
      {phone === "" && email === "" ? null : (
        <p className="crm-q-reach">
          {email === "" ? null : (
            <a href={`mailto:${email}`}>
              <bdi dir="ltr">{email}</bdi>
            </a>
          )}
          {phone === "" ? null : (
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
              <bdi dir="ltr">{phone}</bdi>
            </a>
          )}
        </p>
      )}
    </section>
  );
}

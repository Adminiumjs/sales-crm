/**
 * "Cancel a contract" (§ 356a BGB; product research, not legal advice): a customer who accepted a quote as a consumer
 * keeps the 14-day right of withdrawal (unless the quote was made to their specification), and uses it here with no
 * code and no sign-in. Two steps, as the law asks: the declaration typed (name, the quote's number, the whole contract
 * or part of it, an address for the receipt), then shown back with the locked "Confirm the cancellation" press.
 * Adminium keeps it as typed and answers alike whether a quote of that number exists or not, with a receipt to the
 * address typed; the business checks it against the quote. Shown while the business sells to consumers in the EU, on
 * an install whose config has the door.
 *
 * The browser's check is the legal kit's (`checkWithdrawal`); Adminium holds the stored row to the same rules and its
 * answer wins.
 */
import { checkWithdrawal, kitSetIn, WITHDRAWAL_BUTTONS, type FieldProblem, type WithdrawField } from "@adminiumjs/legal-kit";
import { LoaderCircle, Send } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { BackToQuote, NotFoundCard } from "./LegalPage.tsx";
import { SiteError, type WithdrawalReceipt } from "./site.ts";
import { useSite } from "./siteContext.tsx";

interface Values {
  name: string;
  order_ref: string;
  scope: "all" | "some";
  which: string;
  email: string;
}

const ORDER: WithdrawField[] = ["name", "order_ref", "which", "email"];
const BLANK: Values = { name: "", order_ref: "", scope: "all", which: "", email: "" };

export function Cancel(): ReactNode {
  const { t, locale, legal } = useI18n();
  const site = useSite();
  const id = useId();
  const [values, setValues] = useState<Values>(BLANK);
  const [errs, setErrs] = useState<Partial<Record<WithdrawField | "send", string>>>({});
  const [step, setStep] = useState<"form" | "check" | "done">("form");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<WithdrawalReceipt | null>(null);
  const withdraw = site.withdraw;
  if (!site.settings.euOn || withdraw === null) return <NotFoundCard />;
  const business = site.legal.identity?.name?.trim() ?? "";
  // The kit's own in its languages; in a language the server added, its English under the words written there.
  const buttons = kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", locale, legal);

  const words = (problem: FieldProblem): string =>
    problem === "missing" ? t("customer.cancel.missing") : problem === "too-long" ? t("customer.cancel.tooLong") : problem === "digits" ? t("customer.cancel.digits") : problem === "email" ? t("customer.cancel.badEmail") : t("customer.cancel.plain");

  const set = (field: keyof Values, value: string): void => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrs((e) => {
      const next = { ...e };
      delete next[field as WithdrawField];
      delete next.send;
      return next;
    });
  };

  const next = (): void => {
    const found = checkWithdrawal({ name: values.name, order_ref: values.order_ref, scope: values.scope, which: values.scope === "some" ? values.which : null, email: values.email });
    const out: typeof errs = {};
    for (const field of ORDER) {
      const problem = found[field];
      if (problem !== undefined) out[field] = words(problem);
    }
    setErrs(out);
    if (Object.keys(out).length === 0) setStep("check");
    else document.getElementById(`${id}-${ORDER.find((f) => out[f] !== undefined) ?? "name"}`)?.focus();
  };

  const send = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const receipt = await withdraw({
        name: values.name.trim(),
        order_ref: values.order_ref.trim(),
        scope: values.scope,
        which: values.scope === "some" ? values.which.trim() : null,
        email: values.email.trim().toLowerCase(),
        language: locale,
      });
      setDone(receipt);
      setStep("done");
    } catch (error) {
      const code = error instanceof SiteError ? error.code : null;
      const limited = code === "PUBLIC_LIMIT_REACHED" || code === "PUBLIC_RATE_LIMITED" || code === "RATE_LIMITED";
      setErrs({ send: limited ? t("customer.cancel.limit") : t("customer.cancel.failed") });
    } finally {
      setBusy(false);
    }
  };

  const field = (name: "name" | "order_ref" | "which" | "email", label: string, type = "text"): ReactNode => (
    <div className="crm-field">
      <label className="crm-q-label" htmlFor={`${id}-${name}`}>
        {label}
      </label>
      <input
        id={`${id}-${name}`}
        className="crm-q-input"
        type={type}
        autoComplete={name === "email" ? "email" : name === "name" ? "name" : "off"}
        value={values[name]}
        aria-invalid={errs[name] !== undefined}
        aria-describedby={errs[name] !== undefined ? `${id}-${name}-err` : undefined}
        onChange={(e) => set(name, e.currentTarget.value)}
      />
      {errs[name] === undefined ? null : (
        <p className="crm-q-problem" id={`${id}-${name}-err`}>
          {errs[name]}
        </p>
      )}
    </div>
  );

  return (
    <>
      <BackToQuote />
      <article className="crm-q-card crm-legal" aria-labelledby={`${id}-title`} data-screen="cancel">
        {business === "" ? null : <div className="crm-q-eyebrow">{business}</div>}
        <h1 className="crm-legal-title" id={`${id}-title`}>
          {step === "done" ? t("customer.cancel.doneTitle") : step === "check" ? t("customer.cancel.checkTitle") : buttons.start}
        </h1>
        {step === "form" ? (
          <>
            <p className="crm-legal-fine">{business === "" ? t("customer.cancel.leadPlain") : t("customer.cancel.lead", { business })}</p>
            <div className="crm-legal-fields">
              {field("name", t("customer.cancel.name"))}
              {field("order_ref", t("customer.cancel.ref"))}
              <fieldset className="crm-legal-scope">
                <legend className="crm-q-label">{t("customer.cancel.what")}</legend>
                {(["all", "some"] as const).map((scope) => (
                  <label key={scope} className="crm-tick">
                    <input type="radio" name={`${id}-scope`} checked={values.scope === scope} onChange={() => setValues((v) => ({ ...v, scope }))} />
                    <span>{scope === "all" ? t("customer.cancel.all") : t("customer.cancel.some")}</span>
                  </label>
                ))}
              </fieldset>
              {values.scope === "some" ? field("which", t("customer.cancel.which")) : null}
              {field("email", t("customer.cancel.email"), "email")}
            </div>
            <div className="crm-q-actions">
              <button type="button" className="crm-q-btn" data-tone="accent" onClick={next}>
                {t("customer.cancel.next")}
              </button>
            </div>
          </>
        ) : null}
        {step === "check" ? (
          <>
            <dl className="crm-legal-check">
              <dt>{t("customer.cancel.name")}</dt>
              <dd>{values.name}</dd>
              <dt>{t("customer.cancel.ref")}</dt>
              <dd>{values.order_ref}</dd>
              <dt>{t("customer.cancel.what")}</dt>
              <dd>{values.scope === "all" ? t("customer.cancel.all") : values.which}</dd>
              <dt>{t("customer.cancel.email")}</dt>
              <dd>{values.email}</dd>
            </dl>
            {errs.send === undefined ? null : (
              <p role="alert" className="crm-q-problem">
                {errs.send}
              </p>
            )}
            <div className="crm-q-actions">
              <button type="button" className="crm-q-btn" onClick={() => setStep("form")}>
                {t("customer.cancel.change")}
              </button>
              <button type="button" className="crm-q-btn" data-tone="accent" aria-busy={busy} onClick={() => void send()}>
                {busy ? <LoaderCircle size={15} aria-hidden="true" className="crm-q-spin" /> : <Send size={15} aria-hidden="true" />}
                {buttons.confirm}
              </button>
            </div>
          </>
        ) : null}
        {step === "done" && done !== null ? (
          <p role="status" className="crm-q-state" data-tone="pos">
            <span>{t("customer.cancel.doneBody", { ref: done.number ?? "", email: values.email })}</span>
          </p>
        ) : null}
      </article>
    </>
  );
}

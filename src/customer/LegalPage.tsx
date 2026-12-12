/**
 * One of the business's legal pages (`legal/<page>`), a rules screen: its legal notice, privacy notice and terms as
 * the business wrote them in Adminium (drawn through legal-kit's small Markdown, never as HTML), the legal notice with
 * the business Adminium serves; and, while it sells to consumers in the EU, its withdrawal information with the EU's
 * model withdrawal form naming the business. "Back to your quote" opens the quote the page came from.
 * Product research, not legal advice.
 */
import { kitSetIn, MODEL_FORM, type Block, type Inline } from "@adminiumjs/legal-kit";
import { ArrowLeft } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { blocksOf, KIND_OF, pageName, shown, traderLine, written } from "./legal.ts";
import { go, type LegalPage as Page } from "./route.ts";
import { useSite } from "./siteContext.tsx";

/** A line's words, its links as real links (a web address in a new tab). */
function Words({ parts }: { parts: readonly Inline[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.kind === "link" ? (
          <a key={i} href={part.href} {...(/^https?:/.test(part.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {part.text}
          </a>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/** Blocks of the small Markdown, as text: the text's own headings sit one level under the page's title. */
export function LegalBlocks({ blocks }: { blocks: readonly Block[] }): ReactNode {
  return (
    <div className="crm-legal-text" dir="auto">
      {blocks.map((block, i) => {
        switch (block.kind) {
          case "heading": {
            const H = `h${String(Math.min(4, 1 + Math.max(1, block.level - 1)))}` as "h2" | "h3" | "h4";
            return <H key={i}>{block.text}</H>;
          }
          case "para":
            return (
              <p key={i}>
                <Words parts={block.text} />
              </p>
            );
          case "list": {
            const L = block.ordered ? "ol" : "ul";
            return (
              <L key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Words parts={item} />
                  </li>
                ))}
              </L>
            );
          }
        }
      })}
    </div>
  );
}

/** The EU's model withdrawal form, naming the business. */
function ModelForm({ trader }: { trader: string }): ReactNode {
  const { locale, legal } = useI18n();
  // The kit's own form in its languages; in a language the server added, its English under the words written there.
  const form = kitSetIn(MODEL_FORM, "modelForm", locale, legal);
  return (
    <div className="crm-legal-form" role="group" aria-labelledby="crm-model-form">
      <h2 id="crm-model-form">{form.title}</h2>
      <p>{form.intro}</p>
      <p>
        {form.to.split("{to}")[0]}
        <bdi>{trader}</bdi>
        {form.to.split("{to}")[1] ?? ""}
      </p>
      {form.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <p className="crm-legal-fine">{form.note}</p>
      {form.translation === null ? null : <p className="crm-legal-fine">{form.translation}</p>}
    </div>
  );
}

/** "Back to your quote": the quote this page came from. */
export function BackToQuote(): ReactNode {
  const { t } = useI18n();
  return (
    <button type="button" className="crm-q-btn crm-q-back" onClick={() => go({ view: "quote" })}>
      <ArrowLeft size={15} aria-hidden="true" className="crm-q-flip" />
      {t("customer.legal.back")}
    </button>
  );
}

export function LegalPage({ page }: { page: Page }): ReactNode {
  const { t, locale } = useI18n();
  const site = useSite();
  const legal = site.legal;
  const business = legal.identity?.name?.trim() ?? "";
  const trader = traderLine(legal.identity);
  if (!shown(site.settings, page)) return <NotFoundCard />;
  return (
    <>
      <BackToQuote />
      <article className="crm-q-card crm-legal" aria-labelledby="crm-legal-title" data-screen="legal">
        {business === "" ? null : <div className="crm-q-eyebrow">{business}</div>}
        <h1 className="crm-legal-title" id="crm-legal-title">
          {pageName(page, locale)}
        </h1>
        {written(legal, page) ? <LegalBlocks blocks={blocksOf(legal.texts[KIND_OF[page]])} /> : <p className="crm-legal-fine">{business === "" ? t("customer.legal.notWrittenPlain") : t("customer.legal.notWritten", { business })}</p>}
        {page === "withdrawal" ? <ModelForm trader={trader} /> : null}
        {page === "legal-notice" && trader !== "" ? (
          <div className="crm-legal-text">
            <h2>{t("customer.legal.business")}</h2>
            <p>
              <bdi>{trader}</bdi>
            </p>
          </div>
        ) : null}
      </article>
    </>
  );
}

/** A page that is not there (an address that names none, the withdrawal page while the consumer parts are off). */
export function NotFoundCard(): ReactNode {
  const { t } = useI18n();
  return (
    <section className="crm-q-card crm-q-plain" data-screen="not-found">
      <h1>{t("customer.notFound.heading")}</h1>
      <p>{t("customer.notFound.body")}</p>
    </section>
  );
}

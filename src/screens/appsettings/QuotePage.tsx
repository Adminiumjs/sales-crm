/**
 * SETTINGS › QUOTE PAGE: what the customer's quote page shows of the business, how it looks, and whether the business
 * sells to consumers in the EU. The CRM admin and the person who runs the install write it; Read-only reads it; the
 * server holds everybody else off.
 *
 *  - THE BUSINESS: its name and address, which the quote page names as the seller beside every quote and the legal
 *    notice names as the business. Adminium reads them only while nobody has written the business in Studio › Legal
 *    texts, which then wins.
 *  - THE LOOK: the app's own, or a built-in look (Editorial, Ledger); a line under the name; a logo (an `https:`
 *    address); an accent per theme, held so its words stay readable (the colour the page will show is drawn beside
 *    it). Preview opens the quote page in a new tab with the unsaved values, marked "Preview: not live", through the
 *    skin kit's handshake (`customer/lookPreview.ts`); "Make it live" there saves here.
 *  - A SKIN PACKAGE WORN: when the business's own skin package is worn on the quote page (`skinPackage.ts`), the look
 *    card says so over the look it offers: chosen in Studio › Skins, or chosen by the server's admin for every business
 *    (then only someone who manages Studio can change it), with a link to Studio's Skins for someone who may open it.
 *  - SELLING TO CONSUMERS IN THE EU: off as shipped (every customer a business, as the app always assumed). On, the
 *    quote page adds the withdrawal information, the legal guarantee and "Cancel a contract", and the acceptance
 *    e-mail carries them.
 *  - LEGAL TEXTS: what Adminium still needs for this install, in Studio's own words (legal-kit's `legalNeedLines`).
 */
import { legalNeedLines } from "@adminiumjs/legal-kit";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { heldAccent } from "../../customer/brand.ts";
import { customerAddress, LOOK_COLUMNS, lookHost, type LookValues } from "../../customer/lookPreview.ts";
import { useI18n, useT } from "../../i18n/index.tsx";
import type { MessageKey } from "../../i18n/messages/index.ts";
import { Icon } from "../../shell/icons.tsx";
import type { StaffSession } from "../../staffSession.ts";
import { Loaded, LoadFailed, Skeleton, useCoalesced, useLive, useLoad } from "../../ui/load.tsx";
import type { SettingsRow } from "./data.ts";
import { AskLine, Card, Chips, useSaveSettings, type Rights } from "./parts.tsx";
import { mayOpenStudioSkins, readSkinPackage, type WornPackage } from "./skinPackage.ts";

const HEX = /^#[0-9a-fA-F]{6}$/;
const LOOKS = [
  { key: "", label: "aset.look.own" },
  { key: "editorial", label: "aset.look.editorial" },
  { key: "ledger", label: "aset.look.ledger" },
] as const satisfies readonly { key: string; label: MessageKey }[];

const TEXTS = [
  ["business_name", "aset.business.name", 80],
  ["business_address", "aset.business.address", 200],
] as const;
const LOOK_TEXTS = [
  ["tagline", "aset.look.tagline", 60],
  ["logo", "aset.look.logo", 500],
  ["accent", "aset.look.accent", 7],
  ["accent_dark", "aset.look.accentDark", 7],
] as const;

/** Each look by name, as the sentence about a worn skin package names it ("worn over {skin}"). */
const LOOK_NAMES: Record<string, MessageKey> = { "": "aset.skin.over.own", editorial: "aset.look.editorial", ledger: "aset.look.ledger" };

type Needs = Parameters<typeof legalNeedLines>[0];

/**
 * The business's own skin package, worn on the quote page over the look picked here: chosen in Studio › Skins, or by
 * the server's admin for every business. Nothing while none is worn. `studio`: this person may open Studio's Skins (the
 * link shows only then).
 */
export function SkinPackageNote({ pkg, look, studio }: { pkg: WornPackage | null; look: string; studio: boolean }): ReactNode {
  const t = useT();
  if (pkg === null) return null;
  const skin = t(LOOK_NAMES[look] ?? "aset.skin.over.own");
  return (
    <AskLine icon={<Icon name="layers" size={15} />}>
      <span data-figure="skin-package" data-set={pkg.server ? "server" : undefined}>
        {t(pkg.server ? "aset.skin.server" : "aset.skin.worn", { skin, name: pkg.name })}
        {studio ? (
          <>
            {" "}
            <a className="crm-ast-link" href="/studio/add-ons#skins" target="_blank" rel="noopener" data-action="open-studio-skins">
              {t("aset.skin.open")}
            </a>
          </>
        ) : null}
      </span>
    </AskLine>
  );
}

/** The columns this tab reads, apart from the rest of Settings: an install still on an older version has none of them, and only this tab says so. */
const PAGE_COLUMNS = ["id", "business_name", "business_address", "tagline", "logo", "accent", "accent_dark", "look", "sells_eu"];
const readPage = (session: StaffSession): Promise<SettingsRow | null> => session.list<SettingsRow>("settings", { select: PAGE_COLUMNS, limit: 1 }).then((page) => page.rows[0] ?? null);

/** What Adminium still needs of this install's legal texts; null when it tells this person nothing. */
async function readNeeds(session: StaffSession): Promise<Needs> {
  try {
    const reply = await session.call<{ data?: { reads?: boolean; needs?: { missing?: string[]; identityMissing?: boolean; importFailed?: boolean } | null } }>("GET", `/legal/apps/crm?connectionId=${encodeURIComponent(session.connectionId)}`);
    const needs = reply.data?.needs;
    if (reply.data?.reads !== true || needs === undefined || needs === null) return null;
    return { missing: needs.missing ?? [], identityMissing: needs.identityMissing === true, importFailed: needs.importFailed === true };
  } catch {
    return null;
  }
}

const valueOf = (row: SettingsRow, column: string): string => (typeof row[column] === "string" ? (row[column] as string) : "");
const isOn = (value: unknown): boolean => value === true || value === 1 || value === "1";

export function QuotePageSettings({ session, rights }: { session: StaffSession; rights: Rights }) {
  const t = useT();
  const { locale } = useI18n();
  const { load, reload } = useLoad(() => readPage(session), [session]);
  const soon = useCoalesced(reload);
  useLive(["settings"], soon);
  const row = load.state === "ready" ? load.data : null;
  const { save, busy } = useSaveSettings(session, row, soon);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [needs, setNeeds] = useState<Needs>(null);
  const [pkg, setPkg] = useState<WornPackage | null>(null);
  const [studio, setStudio] = useState(false);
  const can = rights.all && row !== null;
  useEffect(() => {
    let live = true;
    void readNeeds(session).then((answer) => live && setNeeds(answer));
    return () => {
      live = false;
    };
  }, [session, row]);
  // The business's own skin package, as its customers' page reads it; then, only once one is worn, whether to link to Studio.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let live = true;
    void readSkinPackage(customerAddress(window.location.pathname, window.location.origin)).then((worn) => live && setPkg(worn));
    return () => {
      live = false;
    };
  }, [session]);
  useEffect(() => {
    if (pkg === null) return;
    let live = true;
    void mayOpenStudioSkins(session).then((may) => live && setStudio(may));
    return () => {
      live = false;
    };
  }, [session, pkg]);
  // A read of the row ends the drafts it answers.
  useEffect(() => {
    if (row === null) return;
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([column, text]) => text !== valueOf(row, column))));
  }, [row]);

  /** What the look's fields hold now: the drafts over the saved row (what a preview shows). */
  const values = (): LookValues => {
    const out = {} as LookValues;
    for (const column of LOOK_COLUMNS) {
      const typed = drafts[column] ?? (row === null ? "" : valueOf(row, column));
      out[column] = typed.trim() === "" ? null : typed.trim();
    }
    return out;
  };
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const saveLook = async (): Promise<boolean> => {
    const next = valuesRef.current();
    const bad = (next.accent !== null && !HEX.test(next.accent)) || (next.accent_dark !== null && !HEX.test(next.accent_dark));
    if (bad) return false;
    return save({ ...next }, t("aset.look.saved"));
  };
  const host = useMemo(() => (typeof window === "undefined" || !rights.all ? null : lookHost(() => valuesRef.current(), saveLook)), [rights.all]);
  useEffect(() => () => host?.stop(), [host]);
  useEffect(() => host?.push(), [drafts, host]);

  const preview = (): void => {
    if (host === null) return;
    const at = `${customerAddress(window.location.pathname, window.location.origin)}legal/legal-notice#look-preview=${host.issue()}`;
    window.open(at, "_blank");
  };

  const field = (settings: SettingsRow, column: string, key: MessageKey, max: number, area = false, invalid = false) => {
    const was = valueOf(settings, column);
    const value = drafts[column] ?? was;
    const commit = (): void => {
      const typed = drafts[column];
      if (typed === undefined || typed.trim() === was) return;
      if ((column === "accent" || column === "accent_dark") && typed.trim() !== "" && !HEX.test(typed.trim())) return;
      void save({ [column]: typed.trim() === "" ? null : typed.trim() }, t("aset.saved", { what: t(key) }));
    };
    return (
      <div key={column} className="crm-ast-addr-field" data-setting={column}>
        <label htmlFor={`aset-${column}`} className="crm-ast-label">
          {t(key)}
        </label>
        {!can ? (
          <output id={`aset-${column}`} className="crm-ast-read">
            {was === "" ? "—" : was}
          </output>
        ) : area ? (
          <textarea id={`aset-${column}`} className="crm-ast-input crm-ast-textarea mr-fld" rows={2} maxLength={max} value={value} disabled={busy} onChange={(event) => setDrafts((d) => ({ ...d, [column]: event.target.value }))} onBlur={commit} />
        ) : (
          <input id={`aset-${column}`} className="crm-ast-input mr-fld" maxLength={max} value={value} aria-invalid={invalid} onChange={(event) => setDrafts((d) => ({ ...d, [column]: event.target.value }))} onBlur={commit} onKeyDown={(event) => (event.key === "Enter" ? commit() : undefined)} />
        )}
      </div>
    );
  };

  const lines = legalNeedLines(needs, locale);

  return (
    <div role="tabpanel" aria-label={t("aset.tab.page")} className="crm-ast-panel" data-panel="quote-page">
      <Loaded load={load} reload={reload} skeleton={<Skeleton rows={3} height={160} />}>
        {(settings) => {
          if (settings === null) return <LoadFailed reload={reload} />;
          const now = values();
          const held = heldAccent({ accent: now.accent, accent_dark: now.accent_dark }, now.look);
          const badAccent = (column: "accent" | "accent_dark") => (drafts[column] ?? "").trim() !== "" && !HEX.test((drafts[column] ?? "").trim());
          const eu = isOn(settings["sells_eu"]);
          return (
            <>
              <Card name="business" title={t("aset.business.title")} sub={t("aset.business.sub")}>
                <div className="crm-ast-address">{TEXTS.map(([column, key, max]) => field(settings, column, key, max, column === "business_address"))}</div>
              </Card>
              <Card
                name="look"
                title={t("aset.look.title")}
                sub={t("aset.look.sub")}
                aside={
                  host === null ? undefined : (
                    <button type="button" className="crm-btn crm-btn-ghost crm-btn-32 mr-gi" onClick={preview} data-action="look-preview">
                      <Icon name="eye" size={14} />
                      {t("aset.look.preview")}
                    </button>
                  )
                }
              >
                <SkinPackageNote pkg={pkg} look={drafts["look"] ?? valueOf(settings, "look")} studio={studio} />
                <Chips<string>
                  label={t("aset.look.label")}
                  options={LOOKS.map((one) => ({ key: one.key, label: t(one.label) }))}
                  pressed={(key) => (drafts["look"] ?? valueOf(settings, "look")) === key}
                  onPress={can ? (key) => (key === valueOf(settings, "look") ? undefined : void save({ look: key === "" ? null : key }, t("aset.look.saved"))) : null}
                  disabled={busy}
                />
                <div className="crm-ast-address">{LOOK_TEXTS.map(([column, key, max]) => field(settings, column, key, max, false, column === "accent" || column === "accent_dark" ? badAccent(column) : false))}</div>
                {held === null ? null : (
                  <p className="crm-ast-hint" data-figure="held-accent">
                    <span className="crm-ast-swatch" style={{ background: held.light.accent }} aria-hidden="true" />
                    <span className="crm-ast-swatch" style={{ background: held.dark.accent }} aria-hidden="true" />
                    {t("aset.look.held", { light: held.light.accent, dark: held.dark.accent })}
                  </p>
                )}
              </Card>
              <Card name="consumers" title={t("aset.eu.title")} sub={t("aset.eu.sub")}>
                <Chips<"off" | "on">
                  label={t("aset.eu.label")}
                  options={[
                    { key: "off", label: t("aset.eu.off") },
                    { key: "on", label: t("aset.eu.on") },
                  ]}
                  pressed={(key) => (key === "on") === eu}
                  onPress={can ? (key) => ((key === "on") === eu ? undefined : void save({ sells_eu: key === "on" }, t(key === "on" ? "aset.eu.saved.on" : "aset.eu.saved.off"))) : null}
                  disabled={busy}
                />
              </Card>
              {lines === null ? null : (
                <Card name="legal" title={lines.title} sub={lines.where}>
                  <ul className="crm-ast-needs" data-figure="legal-needs">
                    {lines.lines.map((line) => (
                      <li key={line.key}>{line.text}</li>
                    ))}
                  </ul>
                </Card>
              )}
              {!rights.all && <AskLine>{t("aset.ask.admin")}</AskLine>}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}

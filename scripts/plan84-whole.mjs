#!/usr/bin/env node
/**
 * Plan 84 (legal texts, the consumer switch, looks and skins): on the words of Adminium 0.3.91.
 *
 * Changes `whole/manifest.json` only. Finds everything by key or name,
 * asserts what it needs, and is idempotent: run twice, it changes nothing
 * more.
 *
 *   node scripts/plan84-whole.mjs
 *   npm run stage
 *
 * What it does:
 *  - Settings gains the business the quote page names (its name and address,
 *    which Adminium reads as the business while the owner has not written it in
 *    Studio › Legal texts), the page's look (a line under the name, a logo, an
 *    accent per theme, a built-in look) and "Sells to consumers in the EU",
 *    OFF until the owner says yes (Q11): with it off, no consumer part shows.
 *    The CRM admin writes them; the customer's quote link reads the look and
 *    whether the consumer parts show, on every customer surface;
 *  - Adminium keeps the legal texts of each install (legal notice, privacy,
 *    terms, withdrawal information): terms and the withdrawal information are
 *    asked for only while the consumer parts show (the owner's ruling of
 *    2026-12-04). The CRM admin writes and publishes them;
 *  - a quote keeps the legal texts version it was accepted under: staff's
 *    quote takes the newest when it is made, and the customer's accept names
 *    the version the page showed (Adminium judges it; never the browser's
 *    word). The quote's customer link writes it with the answer;
 *  - a quote may be marked as made to the customer's specification (no right
 *    of withdrawal, § 312g(2) Nr. 1 BGB); the page says so while the consumer
 *    parts show;
 *  - a company may be marked as a private person (Q18): staff are warned when
 *    they send it a quote while the consumer parts are off. The customer is
 *    never shown the mark (CD38: the page follows the switch);
 *  - "Cancel a contract" (§ 356a BGB): the kit's `withdrawals` table and its
 *    public door on the quote key, open on every customer surface, its
 *    receipt, and a Cancellations page for the CRM admin and the sales manager;
 *  - the "quote accepted" e-mail carries the terms of the version accepted,
 *    and while the consumer parts show the withdrawal information, the EU's
 *    model withdrawal form and the legal guarantee;
 *  - the customer side: the cancel route and the skin contract 1.1.
 * Product research, not legal advice.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { GUARANTEE, LEGAL_EMAIL_WORDS } from "@adminiumjs/legal-kit";
import {
  WITHDRAWAL_STAFF_WRITABLE,
  euSettingsColumns,
  legalEmailIntro,
  legalEmailParts,
  receiptLinkColumn,
  receiptProducer,
  receiptTemplate,
  withdrawalPeopleCopies,
  withdrawalsTable,
  withdrawEntry,
} from "@adminiumjs/legal-kit/manifest";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = join(APP, "whole", "manifest.json");
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));

const fail = (message) => {
  throw new Error(`plan84-whole: ${message}`);
};
const must = (value, what) => (value === undefined || value === null ? fail(`${what} is not there`) : value);
const tables = must(manifest.requiredSchema?.tables, "requiredSchema.tables");
const table = (ref) => must(tables.find((one) => one.ref === ref), `table ${ref}`);
const role = (key) => must(manifest.roles.find((one) => one.key === key), `role ${key}`);
const LOCALES = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"];
const words = (...row) => {
  if (row.length !== LOCALES.length) fail(`"${row[0]}" is not in eight languages`);
  return Object.fromEntries(LOCALES.map((locale, i) => [locale, row[i]]));
};
/** Puts a column in its place (after `after`), or replaces the one of that name. */
const put = (ref, columnDef, after) => {
  const columns = table(ref).columns;
  const at = columns.findIndex((one) => one.ref === columnDef.ref);
  if (at >= 0) {
    columns[at] = columnDef;
    return;
  }
  const behind = columns.findIndex((one) => one.ref === after);
  if (behind < 0) fail(`column ${ref}.${after} is not there`);
  columns.splice(behind + 1, 0, columnDef);
};
const addAll = (list, items) => {
  for (const item of items) if (!list.includes(item)) list.push(item);
};
/** Puts an entry in a list by a key, or replaces the one with that key. */
const upsert = (list, item, same) => {
  const at = list.findIndex(same);
  if (at >= 0) list[at] = item;
  else list.push(item);
};

// The legal texts Adminium keeps per install, `legalVersion`, `everySurface`, the gate module and the skin contract 1.1.
manifest.compatibility.minAdminiumVersion = "0.3.91";

// ── Settings: the business, the page's look, the consumer switch ─────────────
const LOOK_LABELS = {
  editorial: words("Editorial", "Editorial", "Éditorial", "Redaktionel", "Redakční", "تحريري", "杂志风", "雜誌風"),
  ledger: words("Ledger", "Kontobuch", "Grand livre", "Kontobog", "Účetní kniha", "دفتر الحسابات", "账簿", "帳簿"),
};
const SETTINGS = [
  {
    ref: "business_name",
    type: "text",
    maxLength: 80,
    nullable: true,
    label: words("Business name", "Name des Unternehmens", "Nom de l’entreprise", "Virksomhedens navn", "Název firmy", "اسم النشاط التجاري", "企业名称", "企業名稱"),
    rules: { personal: false },
  },
  {
    ref: "business_address",
    type: "text",
    maxLength: 200,
    nullable: true,
    label: words("Business address", "Anschrift des Unternehmens", "Adresse de l’entreprise", "Virksomhedens adresse", "Adresa firmy", "عنوان النشاط التجاري", "企业地址", "企業地址"),
    rules: { personal: false },
  },
  {
    ref: "tagline",
    type: "text",
    maxLength: 60,
    nullable: true,
    label: words("Tagline", "Slogan", "Accroche", "Slogan", "Slogan", "العبارة التعريفية", "标语", "標語"),
  },
  {
    ref: "logo",
    type: "text",
    maxLength: 500,
    nullable: true,
    semantic: "image",
    label: words("Logo", "Logo", "Logo", "Logo", "Logo", "الشعار", "标志", "標誌"),
  },
  {
    ref: "accent",
    type: "text",
    maxLength: 7,
    nullable: true,
    label: words("Accent colour", "Akzentfarbe", "Couleur d’accent", "Accentfarve", "Barva zvýraznění", "لون التمييز", "强调色", "強調色"),
  },
  {
    ref: "accent_dark",
    type: "text",
    maxLength: 7,
    nullable: true,
    label: words("Accent colour, dark theme", "Akzentfarbe, dunkles Design", "Couleur d’accent, thème sombre", "Accentfarve, mørkt tema", "Barva zvýraznění, tmavý motiv", "لون التمييز، المظهر الداكن", "强调色（深色主题）", "強調色（深色主題）"),
  },
  {
    ref: "look",
    type: "enum",
    enum: ["editorial", "ledger"],
    nullable: true,
    label: words("Look of the quote page", "Erscheinungsbild der Angebotsseite", "Apparence de la page du devis", "Tilbudssidens udseende", "Vzhled stránky nabídky", "مظهر صفحة عرض السعر", "报价页面外观", "報價頁面外觀"),
    rules: { enumLabels: { labels: LOOK_LABELS } },
  },
];
{
  let after = "office_phone";
  for (const column of SETTINGS) {
    put("settings", column, after);
    after = column.ref;
  }
  // Off until the owner says yes (Q11): never read as "unsaid, so on" (the kit's O17 default, CP-E3).
  const [sellsEu, euOn] = euSettingsColumns({ switch: "sells_eu", country: null });
  const { nullable: _unsaid, ...sellsEuSaid } = sellsEu;
  put("settings", { ...sellsEuSaid, default: false }, after);
  // On only for the owner's yes (Q11): the kit's formula reads an empty switch as on (CRM-E1), and a row an earlier
  // version or the sample wrote may hold none.
  put("settings", { ...euOn, rules: { ...euOn.rules, formula: { if: [{ eq: ["sells_eu", true] }, 1, { div: [0, 0] }] } } }, "sells_eu");
}

// ── Adminium keeps the legal texts ──────────────────────────────────────────
manifest.legal = {
  kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
  whenEu: ["terms", "withdrawal_info"],
  eu: { table: "settings", column: "eu_on" },
  // The phone is Studio's to write: `office_phone` comes with the Jobs part, which an early stage leaves out.
  identity: { table: "settings", name: "business_name", address: ["business_address"] },
};
{
  const admin = role("admin");
  addAll(admin.permissions, ["legal:@:edit"]);
}

// ── A quote: the legal texts it was accepted under, made to spec ─────────────
put(
  "quotes",
  {
    ref: "made_to_spec",
    type: "bool",
    default: false,
    label: words(
      "Made to the customer’s specification",
      "Nach Vorgaben des Kunden gefertigt",
      "Fabriqué selon les spécifications du client",
      "Fremstillet efter kundens specifikationer",
      "Vyrobeno podle zadání zákazníka",
      "مصنوع حسب مواصفات العميل",
      "按客户规格定制",
      "依客戶規格訂製",
    ),
  },
  "notes",
);
/*
 * The legal texts version the customer's page showed when they accepted: a number, written by their accept through
 * the quote link only (no staff role writes it). Not Adminium's `legalVersion` rule: its hook would make Adminium
 * refuse the quotes' own move that withdraws the version a newly sent one replaces (STATE_MOVE_REFUSED, plan 84
 * engine finding CRM-E8). The acceptance moment is the quote's own `decided_at`.
 */
put(
  "quotes",
  {
    ref: "legal_version",
    type: "int",
    nullable: true,
    label: words("Legal texts version shown", "Gezeigte Version der Rechtstexte", "Version des textes juridiques affichée", "Viste version af de juridiske tekster", "Zobrazená verze právních textů", "إصدار النصوص القانونية المعروض", "显示的法律文本版本", "顯示的法律文本版本"),
    rules: { personal: false, validation: { min: 1, max: 1000000 } },
  },
  "accepted_name",
);
// Earlier drafts of this pass kept two stamps beside it; they are not part of 0.2.11.
table("quotes").columns = table("quotes").columns.filter((one) => one.ref !== "terms_accepted_at" && one.ref !== "legal_assumed");
{
  // Whoever makes and changes a quote marks it made to spec; the version and its two stamps are Adminium's alone.
  for (const key of ["admin", "sales-manager", "rep"]) {
    const limits = must(role(key).limits?.quotes, `${key}'s quote limits`);
    addAll(must(limits.writable, `${key}'s writable quote columns`), ["made_to_spec"]);
    addAll(must(limits.creatable, `${key}'s creatable quote columns`), ["made_to_spec"]);
  }
  // Who reads quotes column by column reads the new ones.
  for (const key of ["account-manager", "read-only"]) {
    const limits = must(role(key).limits?.quotes, `${key}'s quote limits`);
    limits.readable = must(limits.readable, `${key}'s readable quote columns`).filter((one) => one !== "terms_accepted_at" && one !== "legal_assumed");
    addAll(limits.readable, ["made_to_spec", "legal_version"]);
  }
}
{
  const lock = must(table("quotes").states?.lock, "the quotes' lock");
  // The customer's accept names the version the page showed.
  lock.except = lock.except.filter((one) => one !== "terms_accepted_at" && one !== "legal_assumed");
  addAll(lock.except, ["legal_version"]);
}

// ── A company: a private person (Q18) ───────────────────────────────────────
put(
  "companies",
  {
    ref: "private_person",
    type: "bool",
    default: false,
    label: words("A private person", "Privatperson", "Un particulier", "En privatperson", "Soukromá osoba", "شخص عادي", "个人", "個人"),
  },
  "about",
);

// ── "Cancel a contract": the kit's table, door, receipt, a page ──────────────
const QUOTE_REF = words("Quote number, as typed", "Angebotsnummer, wie eingegeben", "Numéro du devis, tel que saisi", "Tilbudsnummer, som skrevet", "Číslo nabídky, jak bylo napsáno", "رقم عرض السعر كما كُتب", "报价单编号（按输入）", "報價單編號（按輸入）");
const QUOTE = words("Quote", "Angebot", "Devis", "Tilbud", "Nabídka", "عرض سعر", "报价单", "報價單");
const withdrawals0 = () => table("withdrawals");
{
  const withdrawals = withdrawalsTable({ orders: "quotes", labels: { orderRef: QUOTE_REF, order: QUOTE } });
  withdrawals.module = "quotes";
  // The declarant's name and address are a person's, as every other copy of one in the app.
  for (const column of withdrawals.columns) if (column.ref === "name" || column.ref === "email") column.rules = { ...(column.rules ?? {}), personal: true };
  upsert(tables, withdrawals, (one) => one.ref === withdrawals.ref);
}
{
  // On the surface's own key: the quote's key opens one quote by its code, and § 356a asks for no code.
  const entry = { ...withdrawEntry(), module: "quotes" };
  upsert(manifest.publicAccess, entry, (one) => one.table === "withdrawals");
  const copies = must(manifest.people?.[0]?.copies, "people[0].copies");
  for (const copy of withdrawalPeopleCopies()) upsert(copies, copy, (one) => one.table === copy.table && one.column === copy.column);
  const outbox = manifest.outbox;
  outbox.links.withdrawal = "withdrawal_id";
  const outboxTable = table(outbox.table);
  const link = { ...receiptLinkColumn(), label: withdrawals0().label };
  put(outbox.table, link, outboxTable.columns.at(-1).ref === link.ref ? outboxTable.columns.at(-2).ref : outboxTable.columns.at(-1).ref);
  const producer = { ...receiptProducer(), module: "quotes" };
  upsert(outbox.producers, producer, (one) => one.kind === producer.kind);
  outbox.kinds[producer.kind] = "crm-withdrawal-receipt";
  outbox.classes[producer.kind] = "service";
  const kind = must(outboxTable.columns.find((one) => one.ref === outbox.columns.kind), "the outbox's kind column");
  addAll(kind.enum, [producer.kind]);
  kind.rules.enumLabels.labels[producer.kind] = Object.fromEntries(LOCALES.map((locale) => [locale, LEGAL_EMAIL_WORDS[locale].receipt.name]));
  const identity = { name: "{{legal.business.name}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" };
  const receipt = receiptTemplate({ key: "crm-withdrawal-receipt", identity, orderNumber: QUOTE_REF });
  upsert(manifest.emailTemplates, receipt, (one) => one.key === receipt.key);
}
{
  const page = {
    ref: "crm-cancellations",
    template: "page-crud",
    title: { key: "mft.crm.page.cancellations", fallback: "Cancellations" },
    titles: { "de-DE": "Widerrufe", "fr-FR": "Rétractations", "da-DK": "Fortrydelser", "cs-CZ": "Odstoupení", "ar-EG": "طلبات الانسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
    nav: { group: "selling", icon: "file-x", order: 22, offRail: true },
    bindings: { rows: "withdrawals" },
    module: "quotes",
    config: {
      form: {
        v: 2,
        sections: [
          { id: "s1", fields: [{ column: "number", control: "title", span: 2 }, { column: "received_at", control: "datetime" }, { column: "name" }, { column: "email", control: "email" }, { column: "language" }] },
          { id: "s2", fields: [{ column: "order_ref" }, { column: "scope", control: "segmented" }, { column: "which", control: "text", span: 2 }] },
          { id: "s3", fields: [{ column: "order_id", control: "reference" }, { column: "checked", control: "toggle-row" }, { column: "checked_at", control: "datetime" }, { column: "checked_by" }, { column: "staff_note", control: "textarea", span: 2 }] },
        ],
      },
    },
  };
  upsert(manifest.pages, page, (one) => one.ref === page.ref);
  const read = ["table:@withdrawals:read", "table:@withdrawals:update", "table:@withdrawals:read_pii", "page:@crm-cancellations:view"];
  for (const key of ["admin", "sales-manager"]) {
    const holder = role(key);
    holder.permissions = holder.permissions.filter((one) => one !== "page:@crm-cancellations:edit");
    addAll(holder.permissions, read);
    // Staff link a declaration to its quote, tick it checked and note why; what the customer typed and Adminium's stamps stay.
    holder.limits = { ...(holder.limits ?? {}), withdrawals: { writable: [...WITHDRAWAL_STAFF_WRITABLE] } };
  }
}

// ── The customer's quote link: the look, the switch, the version, made to spec ─
{
  const quotes = must(manifest.publicAccess.find((one) => one.table === "quotes" && one.key === "quote"), "the quote link's quotes");
  addAll(quotes.select, ["made_to_spec"]);
  addAll(quotes.writable, ["legal_version"]);
  // On the surface's own key, so a legal page or "Cancel a contract" opened with no quote's code draws the same frame.
  const settings = { table: "settings", module: "quotes", methods: ["GET"], select: ["tagline", "logo", "accent", "accent_dark", "look", "eu_on"], everySurface: true };
  upsert(manifest.publicAccess, settings, (one) => one.table === "settings" && (one.key === undefined || one.key === "quote"));
}

// ── The "quote accepted" e-mail: the terms accepted, and the consumer's parts ─
{
  const template = must(manifest.emailTemplates.find((one) => one.key === "crm-quote-accepted"), "the quote-accepted e-mail");
  // The texts as published when the mail goes, a moment after the accept: the quote keeps the number its page showed.
  const source = { terms: "legal.terms", withdrawalInfo: "legal.withdrawal_info", euOn: "practice.eu_on", version: "legal.version" };
  const identity = { name: "{{legal.business.name}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" };
  for (const locale of LOCALES) {
    const mail = template.locales[locale];
    const own = mail.blocks.filter((block) => block.id === undefined || !String(block.id).startsWith("legal-"));
    const tag = (block) => ({ ...block, id: `legal-${block.id}` });
    const parts = [legalEmailIntro(source, locale, { onlyVersioned: true }), ...legalEmailParts(source, locale, { identity, onlyVersioned: true })].map(tag);
    const guarantee = GUARANTEE[locale];
    parts.push(
      { block: "email.heading", id: "legal-guarantee-title", data: { text: guarantee.title, level: 2, onlyWith: source.euOn } },
      { block: "email.text", id: "legal-guarantee", data: { paras: guarantee.paras, onlyWith: source.euOn } },
    );
    // The page's own closing line stays last.
    const closing = own.at(-1);
    mail.blocks = [...own.slice(0, -1), ...parts, closing];
  }
  // The variables its blocks name, and nothing else (an earlier draft named the quote's own version's texts).
  const vars = new Set(template.vars.filter((name) => !name.startsWith("quote.legal.")));
  for (const [, name] of JSON.stringify(template.locales).matchAll(/\{\{([A-Za-z_.]+)[|}]/g)) vars.add(name);
  template.vars = [...vars];
}

// ── The customer side: the cancel route, the skin contract ──────────────────
{
  const customer = must(manifest.frontends.find((one) => one.side === "customer"), "the customer frontend");
  customer.routes = { manage: "/", cancel: "/cancel" };
  customer.skin = { contract: "1.1" };
}

writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log("plan84-whole: whole/manifest.json written");

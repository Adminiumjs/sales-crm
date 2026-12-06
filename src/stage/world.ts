/**
 * THE VISUAL STAGE'S WORLD: one quote of the sample's business, and a fake
 * link to it per state the customer's page can be in.
 *
 * The stage (`src/stage/main.tsx`, built by `npm run build:visual` and shot by
 * `e2e/visual/quote.visual.ts`) draws the real customer side, `CustomerApp`
 * and the quote page, with no Adminium anywhere. What a link answers is set
 * here, by the state's name in the address (`?state=`): the page under test is
 * the shipped one; only the server is played.
 *
 * Every moment is the ledger's: the quote went out on Mon 20 Jul 2026 and is
 * open until Thu 30 Jul; "today" is Tue 28 Jul in New York. Nothing here is
 * ever in a customer's bundle: `main.tsx` never imports this folder.
 */
import type { LegalTexts, Site, SiteSettings, WithdrawalForm, WithdrawalReceipt } from "../customer/site.ts";
import type { CustomerLine, CustomerQuote, Opened, PayState, QuoteLink, Started, Answered } from "../customer/data.ts";

/** Today where the business is, by the server's clock. */
export const TODAY = "2026-07-28";
/** The browser's clock on the stage (pinned by the spec too): Tue 28 Jul 2026, 10:00 in New York. */
export const NOW = Date.parse("2026-07-28T14:00:00Z");

const LINES: CustomerLine[] = [
  { id: 11, position: 1, description: "Height-adjustable desk, oak top 160 × 80", qty: 24, rate: 1_150, amount: 27_600 },
  { id: 12, position: 2, description: "Task chair, mesh back, black", qty: 24, rate: 690, amount: 16_560 },
  { id: 13, position: 3, description: "Acoustic screen, desk-mounted", qty: 12, rate: 220, amount: 2_640 },
  { id: 14, position: 4, description: "Delivery and fitting, two days", qty: 1, rate: 6_000, amount: 6_000 },
];

const SUBTOTAL = 52_800;
const TAX = 4_686;

/** Q-1002 as its customer reads it: sent, open, no payment asked. */
export const QUOTE: CustomerQuote = {
  id: 2,
  number: "Q-1002",
  version: 1,
  status: "sent",
  validUntil: "2026-07-30",
  currency: "USD",
  taxName: "Sales tax",
  taxRate: 8.875,
  subtotal: SUBTOTAL,
  tax: TAX,
  total: SUBTOTAL + TAX,
  notes: "Prices hold for orders placed by the last day above. Fitting is on weekdays, 8:00 to 17:00.",
  sentAt: new Date("2026-07-20T13:30:00Z"),
  decidedAt: null,
  acceptedName: null,
  payAsk: "off",
  payPct: null,
  payAmount: 0,
  payPaid: 0,
  payRefunded: 0,
  payDue: 0,
  payPaidAt: null,
  payOpen: false,
  madeToSpec: false,
};

const ACCEPTED_AT = new Date("2026-07-28T13:42:00Z");
/** A 30 % deposit asked on acceptance, nothing paid yet. */
const DEPOSIT = { payAsk: "deposit", payPct: 30, payAmount: 17_245.8, payDue: 17_245.8, payOpen: true } as const satisfies Partial<CustomerQuote>;
const WHOLE = { payAsk: "whole", payPct: null, payAmount: SUBTOTAL + TAX, payDue: SUBTOTAL + TAX, payOpen: true } as const satisfies Partial<CustomerQuote>;
const accepted = (more: Partial<CustomerQuote> = {}): CustomerQuote => ({ ...QUOTE, status: "accepted", decidedAt: ACCEPTED_AT, acceptedName: "Priya Raman", ...more });

/** Never answers: a state that waits (opening, taking, checking) stays put for the shot. */
const never = <T,>(): Promise<T> => new Promise<T>(() => undefined);

/** What a state's link answers. Every field is optional; the default is an open, sent quote with payments off. */
interface Script {
  open?: Opened | "wait";
  /** The quote an answer comes back with, or why it was refused. */
  answer?: Answered | "wait";
  offer?: { online: boolean; test: boolean };
  pay?: Started | "wait";
  payState?: PayState | "unknown" | "wait";
  /** Back from the pay page. */
  returning?: boolean;
}

const opened = (quote: CustomerQuote, today = TODAY): Opened => ({ state: "open", quote, lines: LINES, timeZone: "America/New_York", today });
const ONLINE = { online: true, test: false };

export const SCRIPTS: Record<string, Script> = {
  opening: { open: "wait" },
  open: {},
  "open-spec": { open: opened({ ...QUOTE, madeToSpec: true }) },
  "open-plain": { open: opened({ ...QUOTE, validUntil: null, taxRate: 0, tax: 0, total: SUBTOTAL, taxName: null, notes: "" }) },
  "ran-out": { open: opened(QUOTE, "2026-08-03") },
  "answer-wait": { answer: "wait" },
  "answer-name": { answer: { ok: false, why: "name" } },
  "answer-unreachable": { answer: { ok: false, why: "unreachable" } },
  "answer-accepted": { answer: { ok: true, quote: accepted() } },
  "answer-deposit": { answer: { ok: true, quote: accepted(DEPOSIT) }, offer: ONLINE, payState: "none" },
  "answer-whole": { answer: { ok: true, quote: accepted(WHOLE) }, offer: ONLINE, payState: "none" },
  "answer-declined": { answer: { ok: true, quote: { ...QUOTE, status: "declined", decidedAt: ACCEPTED_AT } } },
  accepted: { open: opened(accepted()) },
  "accepted-staff": { open: opened(accepted({ acceptedName: null })) },
  declined: { open: opened({ ...QUOTE, status: "declined", decidedAt: ACCEPTED_AT }) },
  pay: { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "none" },
  "pay-whole": { open: opened(accepted(WHOLE)), offer: ONLINE, payState: "none" },
  "pay-rehearsal": { open: opened(accepted(DEPOSIT)), offer: { online: true, test: true }, payState: "none" },
  "pay-taking": { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "none", pay: "wait" },
  "pay-start-failed": { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "none", pay: { state: "unreachable" } },
  "pay-checking": { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "wait", returning: true },
  "pay-confirming": { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "confirming" },
  "pay-unfinished": { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "failed", returning: true },
  "pay-ran-out": { open: opened(accepted(DEPOSIT)), offer: ONLINE, payState: "expired", returning: true },
  "pay-paid": { open: opened(accepted({ ...DEPOSIT, payPaid: 17_245.8, payDue: 0, payOpen: false, payPaidAt: new Date("2026-07-28T13:50:00Z") })), offer: ONLINE, payState: "paid" },
  "pay-paid-whole": { open: opened(accepted({ ...WHOLE, payPaid: SUBTOTAL + TAX, payDue: 0, payOpen: false, payPaidAt: new Date("2026-07-28T13:50:00Z") })), offer: ONLINE, payState: "paid" },
  "pay-refunded": { open: opened(accepted({ ...DEPOSIT, payRefunded: 17_245.8 })), offer: ONLINE, payState: "none" },
  "pay-off": { open: opened(accepted(DEPOSIT)), offer: { online: false, test: false } },
  gone: { open: { state: "gone" } },
  closed: { open: { state: "closed" } },
  missing: { open: { state: "unknown" } },
  off: { open: { state: "off" } },
  unreachable: { open: { state: "unreachable" } },
};

const settle = <T,>(value: T | "wait"): Promise<T> => (value === "wait" ? never<T>() : Promise.resolve(value));

/** The fake link of a state: what the page reads and what its answers come to. Unknown states open the plain quote. */
export function stageLink(state: string): { link: QuoteLink; returning: boolean } {
  const script = SCRIPTS[state] ?? {};
  let now: Opened = script.open === undefined ? opened(QUOTE) : script.open === "wait" ? opened(QUOTE) : script.open;
  const link: QuoteLink = {
    open: () => (script.open === "wait" ? never<Opened>() : Promise.resolve(now)),
    answer: (_quote, _to, _name) =>
      settle<Answered>(script.answer ?? { ok: true, quote: accepted() }).then((said) => {
        if (said.ok) now = opened(said.quote);
        return said;
      }),
    refresh: () => Promise.resolve(now),
    offer: () => Promise.resolve(script.offer ?? { online: false, test: false }),
    pay: () => settle(script.pay ?? { state: "go", payUrl: "#paying" }),
    payState: () => settle(script.payState ?? "none"),
  };
  return { link, returning: script.returning === true };
}

// ── the side around the quote (`../customer/site.ts`), played ───────────────

/** The business's texts as it wrote them in Studio › Legal texts (sample words, version 3). */
const TEXTS: LegalTexts = {
  version: 3,
  identity: { name: "Meridian Office Furniture Ltd", address: "40 Wharf Road, Larkhill LH2 9QA", email: "quotes@meridian.example", phone: "+44 20 7946 0142" },
  texts: {
    legal_notice: "Meridian Office Furniture Ltd (sample)\n\nRegistered in England and Wales, company number 01234567 (sample).\n\nVAT number GB 123 4567 89 (sample).\n\nDirector: Dana Whitlock (sample).",
    privacy: "## What we keep\n\nThe name you type when you accept a quote, the address the quote was sent to, and what you paid. We keep them to do the work and for the records the law asks for.\n\n## Your rights\n\nAsk us at quotes@meridian.example for a copy of what we hold, or to correct it.",
    terms: "## Prices\n\nPrices are as on the quote, until its last day.\n\n## Delivery and fitting\n\nWe agree a day with you after you accept. Fitting is on weekdays, 8:00 to 17:00.\n\n## Paying\n\nThe deposit the quote asks for is due on acceptance; the rest when the work is done.",
    withdrawal_info: "## Right of withdrawal\n\nYou have the right to withdraw from this contract within 14 days without giving any reason (sample text: the business writes its own).",
  },
};

const SETTINGS: SiteSettings = { tagline: "Office furniture, wholesale", logo: null, accent: null, accent_dark: null, look: null, euOn: false };

/**
 * The side the stage plays, from the address: `legal=none` (a business that wrote nothing yet: no seller, no band),
 * `eu=on` (it sells to consumers in the EU), `look=` (a built-in look), `gate=` (the surface's gate).
 */
export function stageSite(params: URLSearchParams): Site {
  const none = params.get("legal") === "none";
  const legal = none ? { version: null, texts: {}, identity: null } : TEXTS;
  const settings: SiteSettings = {
    ...(none ? { ...SETTINGS, tagline: null } : SETTINGS),
    euOn: params.get("eu") === "on",
    look: params.get("look"),
    accent: params.get("accent"),
    accent_dark: params.get("accentDark"),
  };
  const withdraw = async (_form: WithdrawalForm): Promise<WithdrawalReceipt> => ({ number: "WD-1001", received_at: "2026-07-28T14:00:00Z" });
  return { settings, legal, takesVersion: !none, withdraw, reread: () => Promise.resolve(legal), skin: undefined };
}

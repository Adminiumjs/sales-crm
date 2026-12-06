/**
 * The customer's quote, read and answered through the quote's own link.
 *
 * Nobody signs in here. The link's code opens one quote on the `quote` key
 * (the manifest's `publicAccess`): the quote's own figures and its lines,
 * and nothing of the business's side of it (no list price, no approval, no
 * deal, no person). The server decides everything: which quote the code
 * opens, whether it may still be answered, and what the page may read.
 *
 * What a link can come to:
 *  - `open`      the quote, with its lines;
 *  - `gone`      the code is a quote's, and that quote is not on offer: it was
 *                replaced by a newer version, or it was never sent. The page
 *                is told nothing of it, and nothing of the newer one;
 *  - `unknown`   the code opens nothing;
 *  - `closed`    the link was stopped;
 *  - `off`       this business does not share quotes by link (the part is off);
 *  - `unreachable` no answer.
 *
 * "Today" is the server's, never the browser's: a customer's clock may be a
 * day or a year off, and the page must not say "ran out" on its word.
 *
 * PAYING. Once accepted, a quote may ask for a deposit or the whole amount,
 * as the business set it when the quote was made. Every figure of it is the
 * server's (what is asked, paid, given back and left, and whether it can be
 * paid now: accepted, on a deal that is still on). The page offers "Pay now"
 * only when Adminium says the business takes payments online right now
 * (`payments.available`), and then asks Adminium for the quote's pay link
 * (`payments.start`): the amount is never the page's. Back from the pay page
 * it asks how the quote's newest online payment stands (`payments.state`):
 * still open at the service, the bank confirming it, paid, didn't finish, or
 * the time on that page ran out. With payments off the page reads exactly as
 * it did before.
 */
import { formatters, type Formatters } from "../lib/format.ts";

export interface CustomerQuote {
  id: number;
  number: string;
  version: number;
  status: "sent" | "accepted" | "declined";
  /** `2026-08-27`, or null when the quote names no last day. */
  validUntil: string | null;
  currency: string | null;
  taxName: string | null;
  taxRate: number;
  subtotal: number;
  tax: number;
  total: number;
  notes: string;
  sentAt: Date | null;
  decidedAt: Date | null;
  acceptedName: string | null;
  /** What is asked on acceptance: nothing, a deposit, or the whole amount. A quote made before it was asked asks nothing. */
  payAsk: "off" | "deposit" | "whole";
  /** The deposit's percentage; null when none is asked. */
  payPct: number | null;
  /** What is asked, paid (net of refunds), given back and left: the server's figures. */
  payAmount: number;
  payPaid: number;
  payRefunded: number;
  payDue: number;
  /** When the latest payment arrived; null when none did. */
  payPaidAt: Date | null;
  /** It can be paid now: accepted, on a deal that is not lost, and something asked. */
  payOpen: boolean;
  /** Made to the customer's specification: no right of withdrawal (§ 312g(2) Nr. 1 BGB). An install on 0.2.10 serves none: false. */
  madeToSpec: boolean;
}

export interface CustomerLine {
  id: number;
  position: number;
  description: string;
  qty: number;
  rate: number;
  amount: number;
}

export type Opened =
  | { state: "open"; quote: CustomerQuote; lines: CustomerLine[]; timeZone: string | null; /** Today where the business is, by the SERVER'S clock: `2026-07-28`. */ today: string }
  | { state: "gone" | "unknown" | "closed" | "off" | "unreachable" };

/**
 * What an answer came to. `late`: its last day has passed; `changed`: it was answered or replaced meanwhile;
 * `moved`: the business published new legal texts since the page read them (the page reads them again and asks again).
 */
export type Answered = { ok: true; quote: CustomerQuote } | { ok: false; why: "late" | "changed" | "name" | "unreachable" | "moved" };

type Row = Record<string, unknown>;

/** The few calls of `@adminiumjs/public-client` this page makes: narrow, so a test can stand in. */
export interface QuoteDoor {
  openShared: (token: string) => Promise<"opened" | "unknown" | "closed">;
  /** The key's config: its zone, and its refs (each with the columns a write may carry). */
  config: () => Promise<{ timezone?: string; refs: Record<string, unknown> }>;
  list: (ref: string, options?: { limit?: number }) => Promise<{ data: Row[] }>;
  update: (ref: string, id: string, values: Row) => Promise<Row>;
  /** Paying online: whether it is offered, the pay link, and how a payment stands. */
  payments: {
    available: () => Promise<{ online: boolean; test?: true }>;
    start: (ref: string, id: string) => Promise<{ payUrl: string }>;
    state: (ref: string, id: string) => Promise<{ state: PayState; test?: true }>;
  };
}

/**
 * How the quote's newest online payment stands, as Adminium says it: `none`
 * (none was started), `open` (a checkout is open and the service has not said
 * yet), `confirming` (the bank is confirming it; some ways take days),
 * `paid` (the money arrived; the quote says it once it is written down),
 * `failed` (it did not finish; nothing was taken) or `expired` (the time to
 * pay on the service's page ran out; nothing was taken).
 */
export type PayState = "none" | "open" | "confirming" | "paid" | "failed" | "expired";

const num = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};
const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const moment = (value: unknown): Date | null => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? null : at;
};

export function quoteOf(row: Row): CustomerQuote | null {
  const status = row["status"];
  if (status !== "sent" && status !== "accepted" && status !== "declined") return null;
  return {
    id: num(row["id"]),
    number: text(row["number"]) ?? "",
    version: num(row["version"]) || 1,
    status,
    validUntil: text(row["valid_until"])?.slice(0, 10) ?? null,
    currency: text(row["currency"]),
    taxName: text(row["tax_name"]),
    taxRate: num(row["tax_rate"]),
    subtotal: num(row["subtotal"]),
    tax: num(row["tax"]),
    total: num(row["total"]),
    notes: text(row["notes"]) ?? "",
    sentAt: moment(row["sent_at"]),
    decidedAt: moment(row["decided_at"]),
    acceptedName: text(row["accepted_name"]),
    payAsk: row["pay_ask"] === "deposit" || row["pay_ask"] === "whole" ? row["pay_ask"] : "off",
    payPct: row["pay_pct"] === null || row["pay_pct"] === undefined ? null : num(row["pay_pct"]),
    payAmount: num(row["pay_amount"]),
    payPaid: num(row["pay_paid"]),
    payRefunded: num(row["pay_refunded"]),
    payDue: num(row["pay_due"]),
    payPaidAt: moment(row["pay_paid_at"]),
    payOpen: num(row["pay_open"]) === 1,
    madeToSpec: row["made_to_spec"] === true || row["made_to_spec"] === 1 || row["made_to_spec"] === "1",
  };
}

export function lineOf(row: Row): CustomerLine {
  return {
    id: num(row["id"]),
    position: num(row["position"]),
    description: text(row["description"]) ?? "",
    qty: num(row["qty"]),
    rate: num(row["rate"]),
    amount: num(row["amount"]),
  };
}

/** The server's code on a refusal, however the client throws it. */
const codeOf = (error: unknown): string => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "";
};
const statusOf = (error: unknown): number => {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : 0;
};

/** The name a ref goes by on this install: the table's real name, or that name with a suffix. */
function refOf(refs: Record<string, unknown>, real: string): string {
  return Object.keys(refs).find((ref) => ref === real || ref.startsWith(`${real}_`)) ?? real;
}

/** Whether the business takes payments online right now; `test` while somebody who manages payments rehearses on this address. */
export interface PayOffer {
  online: boolean;
  test: boolean;
}

/** What asking for the pay link came to: the page to go to, the quote as it is now (paid or not payable meanwhile), or no answer. */
export type Started = { state: "go"; payUrl: string } | { state: "changed" } | { state: "unreachable" };

export interface QuoteLink {
  open: () => Promise<Opened>;
  /**
   * Accept (with the name typed, and the legal texts version the page showed) or decline. Reads the quote back before
   * it says anything. The version goes only where the install's config names the quote's column for it: an install
   * on an older version of the app takes none.
   */
  answer: (quote: CustomerQuote, to: "accepted" | "declined", name?: string, version?: number | null) => Promise<Answered>;
  /** The quote as the server has it now, through the link already opened. */
  refresh: () => Promise<Opened>;
  /** Whether "Pay now" may be offered at all. Never throws: no answer is "not now". */
  offer: () => Promise<PayOffer>;
  /** The quote's pay link, from Adminium: the amount is the quote's own, read again there. */
  pay: (quote: CustomerQuote) => Promise<Started>;
  /** How the quote's newest online payment stands; `unknown` when Adminium did not answer. Never throws. */
  payState: (quote: CustomerQuote) => Promise<PayState | "unknown">;
}

/**
 * What the page does with a payment's state when the customer is back from
 * the pay page, the quote as it now reads beside it:
 *  - `paid`: the quote says it is paid (or nothing is left to pay): the paid line;
 *  - `look`: not known yet (a checkout still open, the money arrived but not
 *    yet written onto the quote, or no answer): look again in a moment;
 *  - `confirming`, `failed`, `expired`: say so;
 *  - `ask`: nothing was started: the page as it reads without a payment.
 */
export type AfterPaying = "paid" | "look" | "confirming" | "failed" | "expired" | "ask";
export function afterPaying(state: PayState | "unknown", quote: CustomerQuote): AfterPaying {
  if (quote.payPaid > 0 && quote.payDue <= 0) return "paid";
  if (state === "confirming" || state === "failed" || state === "expired") return state;
  if (state === "none") return "ask";
  return "look";
}

/** What the page offers once a quote is accepted: "Pay now" only while the business takes payments and the quote has something left to pay. */
export function payable(quote: CustomerQuote, offer: PayOffer | null): boolean {
  return offer !== null && offer.online && quote.status === "accepted" && quote.payOpen && quote.payAsk !== "off" && quote.payDue > 0;
}

/**
 * `tables` are the app's tables' real names (`quotes` → `crm_quotes`), from
 * the side's config. `door` is null when the install serves no `quote` key.
 */
export function quoteLink(door: QuoteDoor | null, token: string, tables: Record<string, string>, now: () => Date = () => new Date()): QuoteLink {
  let refs: { quotes: string; lines: string; version: string | null } | null = null;
  let timeZone: string | null = null;

  async function read(): Promise<Opened> {
    if (door === null) return { state: "off" };
    if (refs === null) {
      const config = await door.config();
      timeZone = typeof config.timezone === "string" && config.timezone !== "" ? config.timezone : null;
      const quotes = refOf(config.refs, tables["quotes"] ?? "quotes");
      // An install whose quote link takes the version (0.2.11 on) says so in the ref's writable columns.
      const writable = (config.refs[quotes] as { writable?: unknown } | undefined)?.writable;
      refs = { quotes, lines: refOf(config.refs, tables["quote_lines"] ?? "quote_lines"), version: Array.isArray(writable) && writable.includes("legal_version") ? "legal_version" : null };
    }
    const quote = (await door.list(refs.quotes, { limit: 2 })).data.map(quoteOf).find((one) => one !== null) ?? null;
    if (quote === null) return { state: "gone" };
    const lines = (await door.list(refs.lines, { limit: 200 })).data.map(lineOf).sort((a, b) => a.position - b.position || a.id - b.id);
    return { state: "open", quote, lines, timeZone, today: today(timeZone, now()) };
  }

  const refusal = (error: unknown): Opened => {
    const code = codeOf(error);
    if (code === "LINK_EXPIRED") return { state: "closed" };
    if (code === "PUBLIC_REF_NOT_FOUND" || code === "PUBLIC_KEY_INVALID" || code === "PUBLIC_SWITCHED_OFF" || code === "APP_DISABLED" || code === "SURFACE_OFF" || code === "PUBLIC_KEY_OFF" || code === "PUBLIC_API_DISABLED") return { state: "off" };
    return { state: "unreachable" };
  };

  return {
    async open() {
      if (door === null) return { state: "off" };
      if (token === "") return { state: "unknown" };
      try {
        const opened = await door.openShared(token);
        if (opened !== "opened") return { state: opened };
        return await read();
      } catch (error) {
        return refusal(error);
      }
    },

    async answer(quote, to, name, version) {
      if (door === null || refs === null) return { ok: false, why: "unreachable" };
      const typed = (name ?? "").trim();
      if (to === "accepted" && typed === "") return { ok: false, why: "name" };
      let refused: unknown = null;
      try {
        const named = to === "accepted" && refs.version !== null && typeof version === "number" ? { [refs.version]: version } : {};
        await door.update(refs.quotes, String(quote.id), to === "accepted" ? { status: "accepted", accepted_name: typed, ...named } : { status: "declined" });
      } catch (error) {
        refused = error;
      }
      // Newer legal texts were published since the page read them: nothing was written; read them again and ask again.
      if (codeOf(refused) === "LEGAL_VERSION_MOVED") return { ok: false, why: "moved" };
      // Whatever the reply was (or was not): what the server holds now is the answer.
      let now: Opened;
      try {
        now = await read();
      } catch (error) {
        now = refusal(error);
      }
      if (now.state === "open" && now.quote.status === to && (to === "declined" || refused === null || now.quote.acceptedName === typed)) return { ok: true, quote: now.quote };
      if (now.state === "unreachable") return { ok: false, why: "unreachable" };
      if (now.state === "open" && now.quote.status === "sent") return { ok: false, why: ranOut(now.quote, now.today) || codeOf(refused) === "PUBLIC_TOO_LATE" ? "late" : statusOf(refused) >= 400 && statusOf(refused) < 500 && to === "accepted" ? "name" : "unreachable" };
      return { ok: false, why: "changed" };
    },

    async refresh() {
      if (door === null) return { state: "off" };
      try {
        return await read();
      } catch (error) {
        return refusal(error);
      }
    },

    async offer() {
      if (door === null) return { online: false, test: false };
      try {
        const said = await door.payments.available();
        return { online: said.online === true, test: said.test === true };
      } catch {
        return { online: false, test: false };
      }
    },

    async pay(quote) {
      if (door === null || refs === null) return { state: "changed" };
      try {
        const { payUrl } = await door.payments.start(refs.quotes, String(quote.id));
        return { state: "go", payUrl };
      } catch (error) {
        // Paid meanwhile, a deal lost, payments switched off: the page as the server now has it says which.
        if (codeOf(error) === "PUBLIC_PAY_REFUSED" || statusOf(error) === 404 || statusOf(error) === 409) return { state: "changed" };
        return { state: "unreachable" };
      }
    },

    async payState(quote) {
      if (door === null || refs === null) return "unknown";
      try {
        const said = await door.payments.state(refs.quotes, String(quote.id));
        return said.state;
      } catch {
        return "unknown";
      }
    },
  };
}

/** Today where the business is, as `2026-07-28`. */
export function today(timeZone: string | null, at: Date = new Date()): string {
  return formatters({ locale: "en-US", currency: null, timeZone }).dayKey(at);
}

/** A sent quote whose last day has passed. The server is who refuses the answer; this only words the page. */
export const ranOut = (quote: CustomerQuote, day: string): boolean => quote.status === "sent" && quote.validUntil !== null && quote.validUntil < day;

/** The page's formatters: the reader's language, the quote's own currency, the business's days. */
export function quoteFormatters(locale: string, quote: CustomerQuote, timeZone: string | null): Formatters {
  return formatters({ locale, currency: quote.currency, timeZone });
}

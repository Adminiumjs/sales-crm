/**
 * What the app opens to somebody with no account: one quote by its own link,
 * and nothing of the business's side of it. Beside it, on every customer
 * surface: the page's look, and "Cancel a contract" (plan 84).
 */
import { describe, expect, it } from "vitest";

import released from "../../manifest.json";
import whole from "../../whole/manifest.json";

interface Entry {
  table: string;
  key?: string;
  module?: string;
  methods: string[];
  select?: string[];
  writable?: string[];
  writableValues?: Record<string, unknown[]>;
  writableWhen?: Record<string, unknown>;
  requires?: string[];
  requiresWhen?: Record<string, unknown>;
  filters?: { column: string; op: string; value: unknown }[];
  claim?: Record<string, unknown>;
  visibleWith?: { table: string; via: string };
  level?: string;
  everySurface?: boolean;
  humanCheck?: boolean;
  clientKey?: string;
}
type Doc = { publicAccess?: Entry[]; publicKeys?: Record<string, unknown>; frontends: { side: string; routes?: Record<string, string> }[]; emailTemplates: { key: string; vars?: string[]; locales: Record<string, { blocks: { block: string; data: Record<string, unknown> }[] }> }[] };

/**
 * Everything a customer may ever read of a quote and of a line: F16's list, and `id` to tie a line to its quote; then
 * what the quote asks on acceptance, what was paid and given back and when, what is left, and whether it can be paid
 * now (accepted, on a deal that is not lost); last, whether it is made to the customer's specification (then the page
 * says there is no right to withdraw). Nothing of the deal itself.
 */
const QUOTE = [
  ...["id", "number", "version", "status", "valid_until", "currency", "tax_name", "tax_rate", "subtotal", "tax", "total", "notes", "sent_at", "decided_at", "accepted_name"],
  ...["pay_ask", "pay_pct", "pay_amount", "pay_paid", "pay_refunded", "pay_due", "pay_paid_at", "pay_open"],
  "made_to_spec",
];
const LINE = ["id", "document_id", "position", "description", "qty", "rate", "discount_kind", "discount", "currency", "amount"];

for (const [name, doc] of [
  ["the whole app", whole as unknown as Doc],
  ["the released stage", released as unknown as Doc],
] as const) {
  describe(`the public door of ${name}`, () => {
    // The forms door's entry and the chat's are no browser key's: `forms.test.ts` and `chat.test.ts` hold them.
    const entries = (doc.publicAccess ?? []).filter((entry) => entry.key !== "forms" && entry.key !== "chat");
    const quote = entries.find((entry) => entry.table === "quotes")!;
    const line = entries.find((entry) => entry.table === "quote_lines")!;
    const withdrawal = entries.find((entry) => entry.table === "withdrawals")!;
    const look = entries.find((entry) => entry.table === "settings")!;

    it("is four entries of the Quotes part: two on the quote's own key, and two on every surface's own key", () => {
      expect(entries.map((entry) => entry.table)).toEqual(["quotes", "quote_lines", "withdrawals", "settings"]);
      expect(Object.keys(doc.publicKeys ?? {})).toEqual(["quote"]);
      for (const entry of entries) expect(entry.module).toBe("quotes");
      for (const entry of [quote, line]) {
        expect(entry.key).toBe("quote");
        expect(entry.everySurface).toBeUndefined();
      }
      // A legal page and "Cancel a contract" open with no quote's code, so they ask for none.
      for (const entry of [withdrawal, look]) {
        expect(entry.key).toBeUndefined();
        expect(entry.everySurface).toBe(true);
      }
    });

    it("takes a cancellation from anybody: the form's fields, a human check, and back only its number", () => {
      expect(withdrawal.methods).toEqual(["POST"]);
      expect(withdrawal.humanCheck).toBe(true);
      expect(withdrawal.writable).toEqual(["name", "order_ref", "scope", "which", "email", "language", "client_key"]);
      expect(withdrawal.requires).toEqual(["name", "order_ref", "scope", "email"]);
      expect(withdrawal.select).toEqual(["id", "number", "scope", "received_at"]);
      expect(withdrawal.clientKey).toBe("client_key");
      // The office's half (the quote it found, its check and its note) is never the customer's.
      for (const hidden of ["order_id", "checked", "checked_at", "checked_by", "staff_note", "surface"]) {
        expect(withdrawal.writable, hidden).not.toContain(hidden);
        expect(withdrawal.select, hidden).not.toContain(hidden);
      }
    });

    it("reads of the settings only the page's look and whether the consumer parts show", () => {
      expect(look.methods).toEqual(["GET"]);
      expect(look.select).toEqual(["tagline", "logo", "accent", "accent_dark", "look", "eu_on"]);
      expect(look.writable).toBeUndefined();
      for (const hidden of ["business_name", "business_address", "office_phone", "sells_eu"]) expect(look.select, hidden).not.toContain(hidden);
    });

    it("opens a quote by the code of its own link, mailed only to the address it was sent to", () => {
      expect(quote.claim).toEqual({ by: "token", column: "share_code", own: true, address: "sent_to_email" });
    });

    it("answers exactly the allowed columns of a quote and of a line, and never the code", () => {
      expect(quote.select).toEqual(QUOTE);
      expect(line.select).toEqual(LINE);
      for (const hidden of ["share_code", "deal_id", "deal_state", "list_value", "under_list_pct", "approval", "ask_reason", "decision_note", "asked_by_id", "decided_by_id", "to_email", "sent_to_email", "sent_to_name", "threshold_pct", "withdraw_reason", "accepted_via", "terms_accepted_at", "legal_assumed"]) {
        expect(quote.select, hidden).not.toContain(hidden);
      }
      for (const hidden of ["price_id", "list_rate", "list_amount", "unlisted", "unlisted_amount", "retry_key"]) expect(line.select, hidden).not.toContain(hidden);
    });

    it("keeps the code from everybody on the staff: an answer 'by the customer' came through the mailed link", () => {
      const quotes = (doc as unknown as { requiredSchema: { tables: { ref: string; columns: { ref: string; rules?: { code?: unknown } }[] }[] } }).requiredSchema.tables.find((table) => table.ref === "quotes")!;
      expect(quotes.columns.find((column) => column.ref === "share_code")!.rules?.code).toEqual({ length: 16, hiddenFromStaff: true });
    });

    it("reaches only a quote that was sent, accepted or declined: a draft and a replaced version answer nothing", () => {
      expect(quote.filters).toEqual([{ column: "status", op: "in", value: ["sent", "accepted", "declined"] }]);
      expect(line.visibleWith).toEqual({ table: "quotes", via: "document_id" });
      expect(line.methods).toEqual(["GET"]);
    });

    it("takes one change: a sent quote, still in date, accepted or declined", () => {
      expect(quote.methods).toEqual(["GET", "PATCH"]);
      // With the answer, the version of the legal texts the page showed: Adminium judges it, and stamps when.
      expect(quote.writable).toEqual(["status", "accepted_name", "legal_version"]);
      expect(quote.writableValues).toEqual({ status: ["accepted", "declined"] });
      expect(quote.writableWhen).toEqual({ status: ["sent"] });
      // A name goes in with an Accept and with nothing else; a Decline carries none.
      expect(quote.requiresWhen).toEqual({ accepted_name: { status: ["accepted"] } });
      // "Still in date" is the move's own rule, so it holds the office's late "accepted" too, and the link stays readable.
      const moves = (doc as unknown as { requiredSchema: { tables: { ref: string; states?: { moves: Record<string, unknown[]> } }[] } }).requiredSchema.tables.find((table) => table.ref === "quotes")!.states!.moves["sent"];
      expect(moves).toEqual([{ to: "accepted", requires: { notPast: "valid_until" } }, { to: "declined", requires: { notPast: "valid_until" } }, "withdrawn"]);
    });

    it("has a customer side, and the quote's e-mail carries its link", () => {
      expect(doc.frontends.map((side) => side.side)).toEqual(["staff", "customer"]);
      // The quote's page, and "Cancel a contract" (§ 356a BGB).
      expect(doc.frontends[1]!.routes).toEqual({ manage: "/", cancel: "/cancel" });
      const mail = doc.emailTemplates.find((template) => template.key === "crm-quote-sent")!;
      expect(Object.keys(mail.locales)).toHaveLength(8);
      for (const [language, body] of Object.entries(mail.locales)) {
        const button = body.blocks.find((block) => block.block === "email.button");
        expect(button?.data["url"], language).toBe("{{manage_url}}#{{quote.share_code}}");
        expect(String(button?.data["label"] ?? ""), language).not.toBe("");
      }
    });
  });
}

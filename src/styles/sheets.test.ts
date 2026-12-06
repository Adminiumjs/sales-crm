/**
 * THE QUOTE PAGE'S SHEET READS TOKENS, NOT LITERALS.
 *
 * A look (a skin's tokens) moves the customer side only through what its sheet reads from the tokens. A literal size,
 * corner, weight, face or colour in `customer.css` would stay put under every look, so each is a token (V23: the
 * literal's own value, one for one, in `customer-tokens.css`). What stays literal is listed below with why.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The sheets only the customer side draws with (`base.css` and `tokens.css` are the staff side's too). */
export const CUSTOMER_SHEETS = ["customer.css"];

/** What stays a literal, and why. */
const ALLOWED: Record<string, string> = {
  "font-family: inherit": "a number column's head takes the head row's face",
  "border-radius: inherit": "a logo takes its tile's corners",
};

const read = (f: string) => readFileSync(join(process.cwd(), "src/styles", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("the quote page's sheets", () => {
  for (const f of CUSTOMER_SHEETS) {
    it(`${f} writes no size, corner, weight or face as a literal`, () => {
      const found = [...read(f).matchAll(/(?<![-\w])(font-size|border-radius|font-weight|font-family)\s*:\s*([^;}\n]+?)\s*(?=[;}])/g)]
        .map((m) => `${m[1]}: ${m[2]}`)
        .filter((d) => !d.includes("var(") && ALLOWED[d] === undefined);
      expect(found).toEqual([]);
    });
    it(`${f} draws no colour as a literal`, () => {
      const found = [...read(f).matchAll(/(?<![-\w])(color|background|background-color|border(?:-[a-z-]+)?|fill|stroke|outline)\s*:\s*[^;}]*(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/gi)].map((m) => m[0]);
      expect(found).toEqual([]);
    });
  }
});

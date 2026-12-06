/**
 * EVERY FACE THE CUSTOMER SIDE SERVES SHIPS WITH ITS LICENCE.
 *
 * The faces are under the SIL Open Font License, which asks that the licence travel with the font files. Each folder
 * of `public/fonts/` that holds a `.woff2` holds the OFL text of every family drawn from it (`OFL-<Family>.txt`), and
 * every family a sheet declares in an `@font-face` has its text there. A build copies `public/` as it is.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const FONTS = join(process.cwd(), "public/fonts");
const folders = ["", ...readdirSync(FONTS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)];
const squash = (name: string) => name.replace(/[^A-Za-z0-9]/g, "").toLowerCase();

describe("the faces the customer side serves", () => {
  for (const folder of folders) {
    const files = readdirSync(join(FONTS, folder));
    if (!files.some((f) => f.endsWith(".woff2"))) continue;
    it(`ships the OFL text beside the faces in public/fonts/${folder}`, () => {
      const texts = files.filter((f) => /^OFL-[A-Za-z0-9]+\.txt$/.test(f));
      expect(texts.length).toBeGreaterThan(0);
      for (const t of texts) expect(readFileSync(join(FONTS, folder, t), "utf8")).toContain("SIL Open Font License");
    });
  }
  it("has a licence for every family a sheet declares", () => {
    const sheets = ["base.css", "looks.css"].map((f) => readFileSync(join(process.cwd(), "src/styles", f), "utf8")).join("\n");
    const families = new Set([...sheets.matchAll(/@font-face\s*\{[^}]*font-family:\s*"([^"]+)"/g)].map((m) => squash(m[1]!)));
    const licensed = new Set(folders.flatMap((folder) => readdirSync(join(FONTS, folder)).filter((f) => f.startsWith("OFL-")).map((f) => squash(f.slice(4, -4)))));
    expect([...families].filter((f) => !licensed.has(f))).toEqual([]);
  });
});

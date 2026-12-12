/**
 * THIS APP'S `translations/` FOLDER, READ AS ADMINIUM READS IT.
 *
 * The app keeps every word it shows in `translations/` (`adminium-translations/1`:
 * `index.json`, then `<part>/<tag>.json`). A server takes a package's words only
 * when its reader finds no error in the folder, and `adminium words check` is
 * that reader run by hand; this runs it on every test run, so a word that would
 * be refused at install is refused here first. A warning is not let in either:
 * each one is a word that shows wrong.
 *
 * The reader is the server's own (`apps/server/src/translations/folder.ts`),
 * which is on no registry, so `../testing/translations-folder.ts` is a copy of
 * it, byte for byte; its one import from outside, the editor's ICU check, is
 * the published `@adminiumjs/i18n` under the name the server imports it by. The
 * last block holds the copy to the server's file when an engine checkout sits
 * beside this repo (`ADMINIUM_ENGINE`, or `../adminium`), and skips otherwise.
 *
 * The folder is also what `scripts/words/convert.mjs` writes, with the
 * manifest's labels written back into `whole/manifest.json` from it: the staff
 * screens' words in `staff`, the customer's quote page's in `customer`, the few
 * both draw in `shared`, and a second run changes nothing.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import { drift, plan } from "../../scripts/words/convert.mjs";
// @ts-expect-error — as above.
import { labelsOf, splitIdOf } from "../../scripts/words/inline-manifest.mjs";
// @ts-expect-error — as above.
import config from "../../scripts/words/config.mjs";
import whole from "../../whole/manifest.json" with { type: "json" };
import places from "../../whole/manifest-places.json" with { type: "json" };
import { readTranslationsFolder, TRANSLATIONS_DIR, type FolderProblem, type ReadFolderResult } from "../testing/translations-folder.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

const diskReader =
  (folder: string) =>
  async (path: string): Promise<Buffer | null> => {
    const file = join(folder, ...path.split("/"));
    return existsSync(file) && statSync(file).isFile() ? readFileSync(file) : null;
  };

/** Files under `translations/` the index names no part and language for (the review ledger, `status/`, aside): the CLI's rule. */
function strayFiles(folder: string, result: ReadFolderResult): FolderProblem[] {
  if (result.folder === null) return [];
  const known = new Set(["index.json"]);
  for (const part of result.folder.index.parts) for (const tag of result.folder.index.languages) known.add(`${part}/${tag}.json`);
  const out: FolderProblem[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) {
        if (path !== "status") walk(join(dir, entry.name), path);
      } else if (!known.has(path)) out.push({ level: "warning", path: `${TRANSLATIONS_DIR}/${path}`, message: "index.json names no part and language this file is for, so nothing reads it." });
    }
  };
  walk(join(folder, TRANSLATIONS_DIR), "");
  return out;
}

const said = (problems: readonly FolderProblem[]): string[] => problems.map((problem) => `${problem.level} ${problem.path}${problem.key === undefined ? "" : ` "${problem.key}"`}: ${problem.message}`);

describe("translations/", () => {
  it("is a folder the server takes: no error, no warning, no file nothing reads", async () => {
    const result = await readTranslationsFolder(diskReader(ROOT));
    const problems = [...result.problems, ...strayFiles(ROOT, result)];
    expect(result.folder, said(problems).join("\n")).not.toBeNull();
    expect(said(problems)).toEqual([]);
  });

  it("has every part, in the eight languages, none of them partial, with `|` plural forms", async () => {
    const { folder } = await readTranslationsFolder(diskReader(ROOT));
    expect(folder?.index.parts).toEqual(["staff", "customer", "shared", "manifest"]);
    expect(folder?.index.languages).toEqual(["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"]);
    expect(folder?.index.partial).toEqual([]);
    expect(folder?.index.plural).toBe("pipe");
  });

  it("locks the box a customer says yes to texts by: the words their yes is recorded with, the enquiry form's own", async () => {
    const { folder } = await readTranslationsFolder(diskReader(ROOT));
    expect(folder?.index.locked).toEqual(["text.box"]);
    expect((config as { locked: string[] }).locked).toEqual(folder?.index.locked);
    const box = (whole as unknown as { publicAccess: { textConsent?: { wording: { text: Record<string, string> } } }[] }).publicAccess.find((entry) => entry.textConsent !== undefined)!.textConsent!.wording.text;
    for (const [tag, words] of Object.entries(box)) expect(folder?.words.get("staff")?.get(tag)?.get("text.box"), tag).toBe(words);
    // The form's box is the consent log's to read, as the customer read it: no label of the folder's to edit.
    expect(folder?.words.get("manifest")?.get("en-US")?.has(box["en-US"]!)).toBe(false);
  });

  it("gives the customer's build only its own words and the few both sides draw", async () => {
    const { folder } = await readTranslationsFolder(diskReader(ROOT));
    const keys = (part: "staff" | "customer" | "shared") => [...(folder?.words.get(part)?.get("en-US")?.keys() ?? [])];
    expect(keys("customer").length).toBeGreaterThan(90);
    expect(keys("customer").every((key) => key.startsWith("customer."))).toBe(true);
    expect(keys("shared").every((key) => key.startsWith("base."))).toBe(true);
    expect(keys("staff").length).toBeGreaterThan(4000);
    expect(keys("staff").some((key) => key.startsWith("customer.") || key.startsWith("base."))).toBe(false);
  });

  it("keys a label Adminium reads by where it sits under its English#id, so an edit made there reaches that place alone", async () => {
    const { folder } = await readTranslationsFolder(diskReader(ROOT));
    const english = folder?.words.get("manifest")?.get("en-US");
    const split = [...(english?.keys() ?? [])].filter((key) => key.includes("#"));
    expect(split).toEqual(["Quotes#table:quotes", "Visit notes#table:visit_notes", "Feedback#table:feedback", "Emails#link:emails"]);
    for (const key of split) for (const tag of folder!.index.languages) expect(folder?.words.get("manifest")?.get(tag)?.has(key), `${tag} ${key}`).toBe(true);
    // What stays beside the manifest is only what Adminium reads by its English alone.
    const byId = new Set(labelsOf(whole, ["textConsent"]).filter(({ place }: { place: string }) => splitIdOf(place, whole) !== null).map(({ place }: { place: string }) => place));
    expect(Object.keys(places).filter((place) => byId.has(place))).toEqual([]);
    expect(Object.keys(places)).toHaveLength(107);
  });

  it("is what `node scripts/words/convert.mjs` writes, the manifest's labels and their places with it, and a second run changes nothing", async () => {
    const { files } = (await plan(ROOT, config)) as { files: Record<string, string> };
    expect(Object.keys(files)).toEqual(expect.arrayContaining(["whole/manifest.json", "whole/manifest-places.json"]));
    expect(drift(ROOT, files), "run `node scripts/words/convert.mjs`").toEqual([]);
  });
});

/** Where the engine's source is, if it is beside this repo. */
function engineReader(): string | null {
  const roots = [process.env["ADMINIUM_ENGINE"], join(ROOT, "..", "adminium")].filter((root): root is string => root !== undefined && root !== "");
  for (const root of roots) {
    const file = join(root, "apps/server/src/translations/folder.ts");
    if (existsSync(file)) return file;
  }
  return null;
}

describe("the reader is the server's own", () => {
  const engine = engineReader();

  it.skipIf(engine === null)("byte for byte (an engine checkout beside this repo, or ADMINIUM_ENGINE)", () => {
    expect(readFileSync(new URL("../testing/translations-folder.ts", import.meta.url), "utf8")).toBe(readFileSync(engine as string, "utf8"));
  });
});

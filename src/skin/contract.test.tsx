/**
 * THE QUOTE PAGE'S SKIN CONTRACT, HELD.
 *
 *  - `public/skin-contract.json` is a contract the kit reads, and it says what
 *    the customer side's own code does: the same slots, hosts, required hosts,
 *    routes, rules slots and words as `props.ts`, `hosts.tsx`, `slot.tsx` and
 *    `routes.ts` (the kit's conformance check).
 *  - Its screens are the page's own router's (`SCREENS`), never the manifest's
 *    routes (N3: the legal pages are in the router only). Every one is a rules
 *    screen.
 *  - Each slot's props are the ones the page gives: the header's and the
 *    footer's are built with exactly the contract's fields.
 *  - A minor only adds: every released contract in `skin-contracts/` stays
 *    additive to the current one, and the current one is released as it is.
 *  - The manifest says the contract the clients' side speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, screenKindOf, type PropSpec, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive, checkSkin, contractConformance } from "@adminiumjs/skin-kit/testing";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteContext } from "../customer/siteContext.tsx";
import { I18nProvider, type TFunction } from "../i18n/index.tsx";
import { stageSite } from "../stage/world.ts";
import { useBrand, useFooter } from "./build.ts";
import { FREE_VIEWS, HOSTS, REQUIRED_HOSTS, RULES_SLOTS, SCREENS, SLOT_HOSTS, SLOT_PROPS, type SlotId } from "./props.ts";
import { ROUTES, routeOf } from "./routes.ts";
import { WORDS } from "./slot.tsx";

const root = join(__dirname, "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;
const SLOT_IDS = Object.keys(SLOT_PROPS) as SlotId[];
const FREE: string[] = [...FREE_VIEWS];
/** Every screen the customer side draws. */
const VIEWS: string[] = [...SCREENS];
const screenName = (view: string): string => view;
type Manifest = { frontends: { side: string; routes?: Record<string, string>; skin?: { contract: string } }[] };
const buildManifest = (): Manifest => read("manifest.json") as Manifest;

type V = Record<string, unknown>;

/** Every key path a value has, as `a.b[].c`. */
function keysOf(value: unknown, at = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((v) => keysOf(v, `${at}[]`));
  if (value === null || typeof value !== "object") return [at];
  return Object.entries(value as V).flatMap(([k, v]) => [`${at}${at === "" ? "" : "."}${k}`, ...keysOf(v, `${at}${at === "" ? "" : "."}${k}`)]);
}

/** Every key path a prop spec allows, as `keysOf` writes them. */
function specKeys(spec: PropSpec, at = ""): string[] {
  if (spec.kind === "list") return [at, ...specKeys(spec.of!, `${at}[]`)];
  if (spec.kind !== "object") return [at];
  return [at, ...Object.entries(spec.props ?? {}).flatMap(([k, v]) => specKeys(v, `${at}${at === "" ? "" : "."}${k}`))].filter((p) => p !== "");
}

/** What the page hands the header and the footer, read through its own hooks, for the stage's business with its texts and the consumer parts on. */
function slotValues(): { header: V; footer: V } {
  const out: { header?: V; footer?: V } = {};
  const Read = () => {
    out.header = { brand: useBrand() };
    out.footer = useFooter() as unknown as V;
    return null;
  };
  const site = stageSite(new URLSearchParams("eu=on"));
  renderToStaticMarkup(
    <I18nProvider>
      <SiteContext.Provider value={{ site, setLegal: () => undefined }}>
        <Read />
      </SiteContext.Provider>
    </I18nProvider>,
  );
  return out as { header: V; footer: V };
}

describe("the quote page's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    const parsed = parseContract(contract);
    expect([parsed.app, parsed.contract, parsed.kit, parsed.container]).toEqual(["crm", "1.2", "1.2", "quote"]);
  });

  it("names what the page's own code draws (the kit's conformance check)", () => {
    expect(
      contractConformance(contract, {
        slots: SLOT_IDS,
        hosts: HOSTS,
        slotHosts: SLOT_HOSTS as Record<string, readonly string[]>,
        rulesSlots: RULES_SLOTS,
        routes: ROUTES,
        words: Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id](((k: string) => k) as TFunction) as object)])),
        views: VIEWS.map(screenName),
        free: FREE,
      }),
    ).toEqual([]);
    for (const id of SLOT_IDS) expect(contract.slots[id]?.requiredHosts ?? [], id).toEqual(REQUIRED_HOSTS[id] ?? []);
    expect(Object.keys(contract.slots).filter((id) => contract.slots[id]?.reusable === true)).toEqual([]);
  });

  it("asks the header for the language, never drawn off; the page follows the device's light or dark", () => {
    expect(contract.slots["header"]!.requiredHosts).toEqual([["language"]]);
    expect(contract.hosts).toEqual({ language: {} });
    expect(contract.slots["footer"]!.hosts).toEqual(["language"]);
    expect(contract.slots["announcement"]!.hosts).toBeUndefined();
  });

  it("takes its screens from the page's router, the legal pages among them, and calls every one a rules screen", () => {
    expect(VIEWS).toContain("legal");
    const manifest = buildManifest();
    expect(Object.keys(manifest.frontends.find((f) => f.side === "customer")!.routes ?? {})).not.toContain("legal");
    expect([...contract.screens.rules].sort()).toEqual(VIEWS.map(screenName).sort());
    expect(contract.screens.bare).toEqual([]);
    for (const view of VIEWS) expect(screenKindOf(contract, screenName(view), FREE), view).toBe("rules");
    expect(screenKindOf(contract, "something-new", FREE)).toBe("rules");
  });

  it("lists route ids the page follows: the legal pages and the cancel page, never the quote (it opens only by its code)", () => {
    expect(contract.routes).toEqual([...ROUTES]);
    for (const route of contract.routes) expect(routeOf(route), route).not.toBeNull();
    for (const closed of ["quote", "manage", "pay"]) expect(contract.routes).not.toContain(closed);
  });

  it("gives each slot exactly the props the page gives it", () => {
    for (const id of SLOT_IDS) expect(Object.keys(contract.slots[id]?.props ?? {}).sort(), id).toEqual([...SLOT_PROPS[id]].sort());
    const brand = { kind: "object", props: { name: { kind: "text" }, mark: { kind: "text" }, logo: { kind: "image", optional: true }, tagline: { kind: "text", optional: true } } };
    expect(contract.slots["header"]!.props["brand"]).toEqual(brand);
    expect(contract.slots["footer"]!.props["brand"]).toEqual(brand);
    // The footer's legal links are read-only: a skin may repeat them, never replace them.
    const link = { kind: "list", of: { kind: "object", props: { label: { kind: "text" }, to: { kind: "route" } } } };
    expect(contract.slots["footer"]!.props["legal"]).toEqual(link);
    // How to reach the business: its own addresses (mailto:, tel:), checked targets.
    expect(contract.slots["footer"]!.props["contact"]).toEqual({ kind: "list", of: { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } } } });
    expect(contract.slots["footer"]!.props["line"]).toEqual({ kind: "text", optional: true });
    // The owner's announcement links to a route or a checked address they typed.
    expect(contract.slots["announcement"]!.props["link"]).toEqual({ kind: "object", optional: true, props: { label: { kind: "text" }, to: { kind: "target" } } });
  });

  it("builds the header and the footer with exactly the contract's fields", () => {
    const v = slotValues();
    for (const slot of ["header", "footer"] as const) {
      const allowed = new Set(Object.entries(contract.slots[slot]!.props).flatMap(([k, spec]) => specKeys(spec, k)));
      const given = Object.entries(v[slot]).flatMap(([k, x]) => keysOf(x, k));
      expect(given.filter((path) => !allowed.has(path)), slot).toEqual([]);
      expect(Object.keys(v[slot]).sort(), slot).toEqual(Object.keys(contract.slots[slot]!.props).sort());
    }
    for (const l of v.footer["legal"] as { to: string }[]) expect(contract.routes).toContain(l.to);
  });

  it("keeps the main content and the seller guarded, and the contract button and the legal band out of every slot", () => {
    // The seller (W6) is the page's, under the header; 1.1: the band after the footer (`data-kit-band`).
    expect(contract.guards).toEqual(["[data-kit-band]", '[data-legal="seller"]', "main#main"]);
    for (const id of ["legal", "seller", "quote", "accept", "pay", "privacy"]) {
      expect(Object.keys(contract.slots)).not.toContain(id);
      expect(Object.keys(contract.hosts)).not.toContain(id);
    }
    expect(contract.rulesSlots).toEqual(["header", "footer"]);
  });

  it("reserves the app's own faces, and draws its accent on its tint at AA", () => {
    const tokens = readFileSync(join(root, "src", "styles", "tokens.css"), "utf8");
    const own = readFileSync(join(root, "src", "styles", "customer-tokens.css"), "utf8");
    // Each stack's own face: its first family (the rest are the system's fallbacks).
    const named = [...own.matchAll(/--app-font-(?:text|mono):\s*"([^"]+)"/g)].map((m) => m[1]!);
    expect([...new Set(named)].sort()).toEqual([...contract.reservedFaces].sort());
    // The tint is the accent at 10% (light) and 12% (dark) over its ground; 1.2 (kit 1.2) derives it per theme so.
    expect(tokens).toMatch(/--accent-soft:\s*color-mix\(in srgb, var\(--accent\) 10%, transparent\)/);
    expect(tokens).toMatch(/--accent-soft:\s*color-mix\(in srgb, var\(--accent\) 12%, transparent\)/);
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", { light: 10, dark: 12 }] });
    expect(contract.aaPairs).toEqual([{ fg: "--accent", on: "--accent-soft", need: 4.5 }]);
  });

  it("pins the contract button's corner to the page's own control corner, whatever corners a skin sets", () => {
    const own = readFileSync(join(root, "src", "styles", "customer-tokens.css"), "utf8");
    expect(own).toMatch(/--app-contract-radius:\s*var\(--radius-control\);/);
    const control = /--radius-control:\s*(\d+px);/.exec(own)?.[1];
    expect(contract.contractRadius).toBe(control);
    expect(contract.contractRadius).toBe("12px");
  });

  it("names no page title and no price in any slot: no heading, no together", () => {
    const props = (spec: PropSpec): PropSpec[] => [spec, ...Object.values(spec.props ?? {}).flatMap(props), ...(spec.of === undefined ? [] : props(spec.of))];
    for (const [id, slot] of Object.entries(contract.slots)) {
      expect(slot.together, id).toBeUndefined();
      for (const spec of Object.values(slot.props).flatMap(props)) expect(spec.heading, id).toBeUndefined();
    }
  });

  it("fits a business's own skin package (Fernlight, `skins/fernlight/`), and refuses one that reaches past it", () => {
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const manifest = read("skins/fernlight/manifest.json") as { key: string; addOn: { attaches: { app: string }[]; skin: { of: unknown; data: string; assets: string[] } } };
    expect(manifest.key).toMatch(/^local-/);
    expect(manifest.addOn.attaches).toEqual([{ app: "crm" }]);
    expect(manifest.addOn.skin.of).toEqual({ app: "crm", contract: "1.0" });
    const files = manifest.addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
    for (const file of files) expect(readdirSync(join(root, "skins", "fernlight", file.split("/")[0]!)), file).toContain(file.split("/")[1]);
    // Every face it brings carries its licence beside it.
    for (const face of fern["faces"] as { file: string }[]) expect(files.some((f) => /OFL-.*\.txt$/.test(f) && f.startsWith(face.file.split("/")[0]!))).toBe(true);
    // Its words in every language the quote page speaks.
    expect(Object.keys(fern["words"] as object).sort()).toEqual(["ar", "cs", "da", "de", "en", "fr", "zh-CN", "zh-TW"]);
    const bad = (change: (s: Record<string, unknown>) => void) => {
      const copy = structuredClone(fern);
      change(copy);
      return checkSkin(contract, copy, files).ok;
    };
    const slots = (s: Record<string, unknown>) => s["slots"] as Record<string, Record<string, unknown>>;
    // A slot inside a screen's main (the quote, paying), a legal slot, a prop the page never gives, a host the page
    // has not, a link out of the page, the language left out of the header, the app's own face declared, another
    // app's contract.
    expect(bad((s) => (slots(s)["quote"] = { t: "text", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["pay"] = { t: "text", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["legal"] = { t: "text", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["footer"]!["c"] as unknown[]).push({ t: "text", text: "{brand.email}" }))).toBe(false);
    expect(bad((s) => (slots(s)["announcement"]!["c"] as unknown[]).push({ t: "host", name: "language" }))).toBe(false);
    expect(bad((s) => (slots(s)["footer"]!["c"] as unknown[]).push({ t: "host", name: "theme" }))).toBe(false);
    expect(bad((s) => (slots(s)["footer"]!["c"] as unknown[]).push({ t: "link", to: "javascript:alert(1)", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["footer"]!["c"] as unknown[]).push({ t: "link", to: "//evil.example", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["footer"]!["c"] as unknown[]).push({ t: "link", to: "home", text: "x" }))).toBe(false);
    expect(bad((s) => (slots(s)["header"] = { t: "stack", c: [{ t: "text", text: "{brand.name}" }] }))).toBe(false);
    expect(bad((s) => (s["faces"] as unknown[]).push({ family: "Manrope", file: "fonts/archivo.woff2", weight: "400" }))).toBe(false);
    expect(bad((s) => (s["of"] = { app: "clinic", contract: "1.0" }))).toBe(false);
  });

  it("shows no pages: one quote page has no site to hold one", () => {
    expect(parseContract(contract).pages).toBeUndefined();
  });

  it("is released as it is, and only adds within a major", () => {
    expect(read(`skin-contracts/${contract.contract}.json`)).toEqual(contract);
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("is the contract the manifest says the customer side speaks", () => {
    const manifest = buildManifest();
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: contract.contract });
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
    expect((read("whole/manifest.json") as Manifest).frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: "1.2" });
  });
});


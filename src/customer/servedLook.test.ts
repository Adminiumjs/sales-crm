/**
 * A SERVED LOOK (plan 86 K2): a preview or throwaway server names one of the quote page's looks in the customer
 * `surface-config.json` (`look`), and the page wears it for that page load instead of the saved choice:
 *
 *   - each look the page offers is read from the config and worn (the root's `data-look`; none for the app's own,
 *     which the config names `own`);
 *   - an unknown id, a non-string or "" is passed over: the saved choice stays;
 *   - nothing is kept: no setting written, nothing in local or session storage, and the next page load (nothing
 *     served) wears the saved choice again;
 *   - a preview tab's unsaved look (the staff side's "Quote page" preview) still wins over it.
 *
 * The page is read as `loadSite` reads it, through a hand-built browser: the served config by `fetch`, the saved
 * settings row by the public client; the look then worn as `Frame` wears it (`lookWorn`, then `wearBrand`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
let savedLook: string | null = null;

vi.mock("../publicConfig.ts", () => ({
  resolveSurfaceConfig: async () => ({ baseUrl: "http://crm.test", publishableKey: "pk_test", tables: {} }),
}));

vi.mock("@adminiumjs/public-client", async (original) => ({
  ...(await original<typeof import("@adminiumjs/public-client")>()),
  // The side's client: it answers the two reads the page makes, and notes every call (a write would show here).
  createPublicClient: () =>
    new Proxy(
      {},
      {
        get: (_t, name: string) => {
          if (name === "then") return undefined;
          return async (...args: unknown[]) => {
            calls.push(`${name}(${args.map((a) => JSON.stringify(a)).join(",")})`);
            if (name === "config") return { refs: { settings: {} } };
            if (name === "list") return { data: [{ id: 1, tagline: null, logo: null, accent: null, accent_dark: null, look: savedLook, eu_on: 0 }] };
            throw new Error(`unexpected call: ${name}`);
          };
        },
      },
    ),
}));

const { wearBrand } = await import("./brand.ts");
const { checkedLook, lookWorn } = await import("./lookPreview.ts");
const { LOOK_IDS, OWN_LOOK_ID, servedLookOf } = await import("./looks.ts");
const { loadSite } = await import("./site.ts");

/** The smallest storage a page keeps things in, noting every write. */
function storage(name: string): Storage {
  const held = new Map<string, string>();
  return {
    get length() {
      return held.size;
    },
    key: (i: number) => [...held.keys()][i] ?? null,
    getItem: (k: string) => held.get(k) ?? null,
    setItem: (k: string, v: string) => {
      calls.push(`${name}.setItem(${k}=${v})`);
      held.set(k, v);
    },
    removeItem: (k: string) => void held.delete(k),
    clear: () => held.clear(),
  };
}

/** The page's root, as `wearBrand` writes it. */
const attrs = new Map<string, string>();
const worn = (): string => attrs.get("data-look") ?? OWN_LOOK_ID;

/** The served config, with `look` as given (left out when undefined). */
let served: Record<string, unknown> = {};

beforeEach(() => {
  calls.length = 0;
  attrs.clear();
  savedLook = null;
  served = {};
  vi.stubGlobal("window", { location: { pathname: "/", origin: "http://crm.test", hash: "", search: "" }, localStorage: storage("localStorage"), sessionStorage: storage("sessionStorage") });
  vi.stubGlobal("document", {
    documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v), removeAttribute: (k: string) => attrs.delete(k), getAttribute: (k: string) => attrs.get(k) ?? null },
    head: { append: () => undefined },
    createElement: () => ({ dataset: {}, textContent: "", remove: () => undefined }),
  });
  vi.stubGlobal("fetch", async (url: string) => {
    if (!String(url).endsWith("surface-config.json")) return new Response(null, { status: 404 });
    return Response.json(served);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** One page load: the side read, then the look worn as `Frame` wears it (no skin package, no preview unless given). */
async function load(look: unknown, saved: string | null, preview: Record<string, string | null> | null = null): Promise<() => void> {
  served = look === undefined ? {} : { look };
  savedLook = saved;
  const site = await loadSite();
  const shown = preview === null ? null : { state: "shown" as const, values: checkedLook(preview) };
  return wearBrand(lookWorn(site.settings, shown, site.look ?? null), null);
}

/** Every look the page offers, as the config names it: the app's own, then the built-in ones. */
const OFFERED = [OWN_LOOK_ID, ...LOOK_IDS] as const;

describe("the served config's look", () => {
  for (const id of OFFERED) {
    it(`wears ${id} when the config names it, over the saved choice`, async () => {
      // A saved choice other than the one served, so wearing the served one shows.
      const saved = id === "ledger" ? "editorial" : "ledger";
      await load(id, saved);
      expect(worn()).toBe(id);
    });
  }

  it("passes over an unknown id, a non-string and an empty string: the saved choice stays", async () => {
    for (const look of ["glitter", "Ledger", "OWN", 3, "", null, true, { id: "ledger" }, ["ledger"]]) {
      expect(servedLookOf(look), JSON.stringify(look)).toBeNull();
      attrs.clear();
      await load(look, "editorial");
      expect(worn(), JSON.stringify(look)).toBe("editorial");
      expect((await loadSite()).look, JSON.stringify(look)).toBeUndefined();
    }
  });

  it("keeps nothing: no setting written, no storage, and the next load wears the saved choice again", async () => {
    await load("ledger", "editorial");
    expect(worn()).toBe("ledger");
    // The side's client was only read from: its config and the settings row.
    expect(calls.filter((c) => !c.startsWith("config(") && !c.startsWith("list("))).toEqual([]);
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
    // The next page load serves no look: the saved choice is worn, nothing of the last one left.
    attrs.clear();
    await load(undefined, "editorial");
    expect(worn()).toBe("editorial");
    expect(calls.filter((c) => !c.startsWith("config(") && !c.startsWith("list("))).toEqual([]);
  });

  it("takes the look off again with the page's frame", async () => {
    const off = await load("editorial", null);
    expect(worn()).toBe("editorial");
    off();
    expect(attrs.has("data-look")).toBe(false);
  });

  it("stands in for the saved choice only: a preview tab's unsaved look still wins", async () => {
    // The owner previews Editorial over a saved Ledger while the server serves the app's own: the preview is worn.
    await load(OWN_LOOK_ID, "ledger", { look: "editorial" });
    expect(worn()).toBe("editorial");
    // Previewing the app's own (no look) over a served Ledger: the app's own.
    attrs.clear();
    await load("ledger", "editorial", { look: "" });
    expect(worn()).toBe(OWN_LOOK_ID);
    // A preview that changes only the line under the name leaves the served look worn.
    attrs.clear();
    await load("ledger", "editorial", { tagline: "Office furniture" });
    expect(worn()).toBe("ledger");
    // And the order on its own: preview, then served, then saved.
    const saved = { tagline: null, logo: null, accent: null, accent_dark: null, look: "editorial", euOn: false };
    expect(lookWorn(saved, null, null)).toBe("editorial");
    expect(lookWorn(saved, null, "ledger")).toBe("ledger");
    expect(lookWorn(saved, null, OWN_LOOK_ID)).toBeNull();
    expect(lookWorn(saved, { state: "shown", values: { look: "ledger" } }, OWN_LOOK_ID)).toBe("ledger");
  });
});

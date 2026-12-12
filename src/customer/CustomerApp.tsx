/**
 * The customer side, from the moment the bundle runs: one page, the quote a
 * link opens. It reads the side's config (the `quote` key Adminium serves
 * beside the bundle), takes the code from the address after `#`, and hands
 * both to the page. Nobody signs in and nothing of the staff side is loaded.
 *
 * BACK FROM PAYING. The pay page sends the customer back to this side's own
 * address, with nothing after it: a pay link is forwarded, and must never hand
 * over the quote. So before leaving, this tab keeps which quote it was (the
 * code the customer already holds, in this tab's own storage, gone with the
 * tab), and on the way back it opens that quote and looks for the payment.
 */
import "../styles/customer-tokens.css";
import "@adminiumjs/skin-kit/contract.css";
import "../styles/customer.css";
import "../styles/looks.css";

import { createPublicClient } from "@adminiumjs/public-client";
import type { Gate } from "@adminiumjs/public-client/gate";
import { useEffect, useMemo, useState } from "react";

import { I18nProvider, preloadChangedWords } from "../i18n/index.tsx";
import { mountKey } from "../lib/mountKey.ts";
import { resolveSurfaceConfig } from "../publicConfig.ts";
import { configBase } from "../staffConnection.ts";
import { bootSkin } from "../skin/kit.tsx";
import { startLookPreview } from "./lookPreview.ts";
import { Cancel } from "./Cancel.tsx";
import { quoteLink, type QuoteDoor, type QuoteLink } from "./data.ts";
import { Frame } from "./Frame.tsx";
import { Gated } from "./Gated.tsx";
import { LegalPage, NotFoundCard } from "./LegalPage.tsx";
import { QuotePage, type Paying } from "./QuotePage.tsx";
import { keepQuoteCode, useRoute, type Route } from "./route.ts";
import { GATE, loadSite, useGate, type Site } from "./site.ts";
import { SiteContext, type SiteValue } from "./siteContext.tsx";

/** Where this tab keeps the quote it went to pay for, and how long that holds. */
const PAYING_KEY = mountKey("crm-quote-paying");
const PAYING_HOLDS_MS = 3 * 3_600_000;

/** The quote this tab went to pay for, when it did so lately; null otherwise. Never throws: storage may be refused. */
export function wentToPay(storage: Pick<Storage, "getItem"> | null, now = Date.now()): string | null {
  try {
    const raw = storage?.getItem(PAYING_KEY) ?? null;
    if (raw === null) return null;
    const kept = JSON.parse(raw) as { code?: unknown; at?: unknown };
    if (typeof kept.code !== "string" || typeof kept.at !== "number" || now - kept.at > PAYING_HOLDS_MS) return null;
    return codeOf(kept.code) === "" ? null : kept.code;
  } catch {
    return null;
  }
}

function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** The code a link carries: what follows `#`, and nothing that is not a code's letter. */
export function codeOf(hash: string): string {
  let raw = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // Not an encoded fragment: read it as it is.
  }
  const code = raw.trim();
  return /^[A-Za-z0-9-]{4,64}$/.test(code) ? code : "";
}

/** The client's calls the page makes, payments among them: a client that lacked one would not build. */
const doorOf = (client: ReturnType<typeof createPublicClient> | null): QuoteDoor | null => client;

/** The link this page opens, and how it came to be open. */
export interface Opening {
  link: QuoteLink;
  paying: Paying;
}

async function openLink(): Promise<Opening> {
  const config = await resolveSurfaceConfig();
  const key = config?.publicKeys?.["quote"];
  const side = await sideFacts();
  /*
   * Somebody who manages payments, rehearsing on this address, writes with
   * their own sign-in: the token their writes carry comes with the side's
   * config, to them alone. Anybody else's client carries none.
   */
  const options = { baseUrl: config?.baseUrl ?? "", publishableKey: key ?? "", onSurfaceRefused: GATE.refused, ...(side.csrfToken === null ? {} : { csrfToken: side.csrfToken }) } as Parameters<typeof createPublicClient>[0];
  const client = config === null || key === undefined ? null : createPublicClient(options);
  const storage = tabStorage();
  const typed = codeOf(window.location.hash);
  const kept = wentToPay(storage);
  // Back from the pay page (no code in the address), or the same quote's link opened again in this tab.
  const returning = kept !== null && (typed === "" || typed === kept);
  try {
    storage?.removeItem(PAYING_KEY);
  } catch {
    // Kept a while longer; it ends with the tab.
  }
  const code = typed !== "" ? typed : (kept ?? "");
  keepQuoteCode(code);
  return {
    link: quoteLink(doorOf(client), code, config?.tables ?? {}, side.clock),
    paying: {
      returning,
      leave: (payUrl) => {
        try {
          storage?.setItem(PAYING_KEY, JSON.stringify({ code, at: Date.now() }));
        } catch {
          // Without it the customer comes back to the address the e-mail gave them, which still opens the quote.
        }
        window.location.assign(payUrl);
      },
    },
  };
}

/**
 * What the side's config says beyond the key: the server's clock, from the
 * `now` it carries (how far this browser's clock is from it, kept for the
 * life of the page; with no answer the browser's own clock stands in, and the
 * server still refuses a late answer), and a rehearsing person's write token.
 */
async function sideFacts(): Promise<{ clock: () => Date; csrfToken: string | null }> {
  try {
    const res = await fetch(`${configBase(import.meta.env.BASE_URL, window.location.pathname)}surface-config.json`, { cache: "no-store" });
    const doc = res.ok ? ((await res.json()) as { now?: unknown; rehearsal?: { csrfToken?: unknown } | null }) : {};
    const at = typeof doc.now === "string" ? new Date(doc.now).getTime() : Number.NaN;
    const token = typeof doc.rehearsal?.csrfToken === "string" && doc.rehearsal.csrfToken !== "" ? doc.rehearsal.csrfToken : null;
    if (Number.isFinite(at)) {
      const ahead = at - Date.now();
      return { clock: () => new Date(Date.now() + ahead), csrfToken: token };
    }
    return { clock: () => new Date(), csrfToken: token };
  } catch {
    // The browser's clock, and no token.
  }
  return { clock: () => new Date(), csrfToken: null };
}

/**
 * The customer side: the side around the quote read once (`site.ts`) and the business's own skin package worn, before
 * the first paint; then the screen the address names (`route.ts`): the quote its link opens, a legal page, "Cancel a
 * contract", or, behind the surface's gate, the gated screen (the legal pages and "Cancel a contract" stay open).
 * `open` and `site` are the stage's (`src/stage/`) in a test; a real start reads Adminium.
 */
export default function CustomerApp({ open = openLink, site: readSite = startSite }: { open?: () => Promise<Opening>; site?: () => Promise<Site> }) {
  const [opening, setOpening] = useState<Opening | null>(null);
  const [site, setSite] = useState<Site | null>(null);
  const route = useRoute();
  const gate = useGate();
  useEffect(() => {
    let live = true;
    void readSite().then((next) => {
      if (live) setSite(next);
    });
    return () => {
      live = false;
    };
  }, [readSite]);
  const onQuote = route.view === "quote";
  useEffect(() => {
    if (!onQuote) return;
    let live = true;
    const read = (): void => {
      void open().then((next) => {
        if (live) setOpening(next);
      });
    };
    read();
    // Another link pasted over this one in the same tab is another quote.
    window.addEventListener("hashchange", read);
    return () => {
      live = false;
      window.removeEventListener("hashchange", read);
    };
  }, [open, onQuote]);
  const value = useMemo<SiteValue | null>(() => (site === null ? null : { site, setLegal: (legal) => setSite((was) => (was === null ? was : { ...was, legal })) }), [site]);
  // The provider starts once the side's config is read: a language the server added is one the page may open in.
  return value === null ? null : (
    <I18nProvider>
      <SiteContext.Provider value={value}>
        <Screen route={route} gate={gate} opening={opening} />
      </SiteContext.Provider>
    </I18nProvider>
  );
}

/** The screens a gated side still draws: the legal pages and "Cancel a contract" (they answer on every surface). */
const OPEN_PAST_GATE: readonly Route["view"][] = ["legal", "cancel"];

function Screen({ route, gate, opening }: { route: Route; gate: Gate | null; opening: Opening | null }) {
  if (gate !== null && !OPEN_PAST_GATE.includes(route.view)) {
    return (
      <Frame screen="gated">
        <Gated gate={gate} />
      </Frame>
    );
  }
  if (route.view === "legal") {
    return (
      <Frame screen="legal">
        <LegalPage page={route.page} />
      </Frame>
    );
  }
  if (route.view === "cancel") {
    return (
      <Frame screen="cancel">
        <Cancel />
      </Frame>
    );
  }
  if (route.view === "not-found") {
    return (
      <Frame screen="not-found">
        <NotFoundCard />
      </Frame>
    );
  }
  return opening === null ? null : <QuotePage link={opening.link} paying={opening.paying} />;
}

/** A real start: the side as Adminium serves it, and its skin worn before the first paint. */
async function startSite(): Promise<Site> {
  const site = await loadSite();
  // The words people changed in Adminium for the language the page opens in, before the first frame (none asked when
  // the config names no folder; a failed ask is no change).
  await preloadChangedWords();
  await bootSkin(site.skin);
  // A tab the staff side opened to preview an unsaved look: its values, from that window only, on this origin only.
  startLookPreview([window.location.origin]);
  return site;
}

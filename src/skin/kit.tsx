/**
 * A BUSINESS'S OWN SKIN PACKAGE, WORN BY ITS CUSTOMERS' QUOTE PAGE.
 *
 * Adminium hands an install's skin in its customer `surface-config.json`
 * (`skin`): one business's own look, as data, written for this build's
 * contract (`public/skin-contract.json`). The start-up is the skin kit's
 * (`createSkinBoot`), the same in every app; what is the CRM's is said here:
 *
 *   - its host (`hosts.tsx`: the language, never drawn off), handed as a
 *     function, read when a screen is drawn (0.3.91);
 *   - its links (a route id followed by the page's own navigation, its
 *     address under the side's mount for a new tab);
 *   - the screens a skin may dress: none. Every screen is a rules screen, a
 *     screen added later too.
 *
 * `bootSkin` loads the skin within the kit's budget or not at all, before the
 * first paint; `?skin=off` never loads one. Whatever fails (a package that
 * doesn't fit the contract, a file that can't be read, the budget) is said in
 * the console and the page draws the app's own look; Studio in the dashboard
 * says the same to the owner.
 *
 * NEVER ON THE STAGE OR THE STAFF SIDE: only the customer side's start on a
 * real Adminium (`../customer/CustomerApp.tsx`) calls it, with a served config.
 */
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot, type SkinBoot, type SkinBootOptions } from "@adminiumjs/skin-kit/boot";
import type { SkinLinkProps } from "@adminiumjs/skin-kit/react";
import type { MouseEvent, ReactNode } from "react";

import CONTRACT_JSON from "../../public/skin-contract.json";
import { useI18n, type TFunction } from "../i18n/index.tsx";
import { HOST_DRAWERS } from "./hosts.tsx";
import { FREE_VIEWS, type SlotId } from "./props.ts";
import { hrefOf, routeOf, ROUTES, type RouteId } from "./routes.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

const plainClick = (e: MouseEvent): boolean => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

/**
 * A skin's link. A route id the page can open is its own navigation on a plain click, and its address under the
 * side's mount otherwise (a new tab, a copied link); an address the page checked (`mailto:`, `https:`) or a part of
 * the page (`#sk-…`) is drawn as it is; anything else draws its words with no link.
 */
export function SkinLink({ to, external, className, label, children }: SkinLinkProps): ReactNode {
  const named = { ...(className === undefined ? {} : { className }), ...(label === undefined ? {} : { "aria-label": label }) };
  if (external || to.startsWith("#")) {
    return (
      <a href={to} {...named} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  const open = routeOf(to);
  if (open === null || !(ROUTES as readonly string[]).includes(to)) return <span {...named}>{children}</span>;
  return (
    <a
      href={hrefOf(to as RouteId)}
      {...named}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        open();
      }}
    >
      {children}
    </a>
  );
}

/** The CRM's start-up: its host, links and the screens a skin may dress. `more` is for tests only. */
export function makeSkinBoot(more: Pick<SkinBootOptions, "loadOptions" | "log" | "onNewer" | "rereadMs"> = {}): SkinBoot {
  return createSkinBoot(CONTRACT, {
    hosts: () => HOST_DRAWERS,
    // The contract lists no icons: no slot is handed one.
    icon: () => null,
    free: [...FREE_VIEWS],
    viewName: (view: string) => view,
    renderLink: (props) => <SkinLink {...props} />,
    ...more,
  });
}

/** The customer side's one skin start-up. */
export const SKIN: SkinBoot = makeSkinBoot();

/** Load and apply the config's skin, once, before the first paint. Never throws: any failure is the app's own look. */
export const bootSkin = (entry: unknown, reread?: () => Promise<unknown>): Promise<void> => SKIN.boot(entry, reread);

/** A slot's own words, read as it draws, in the customer's language. */
const wordsIn =
  (t: TFunction) =>
  (slot: string): Readonly<Record<string, string>> =>
    (WORDS as Record<string, ((tt: TFunction) => Record<string, string>) | undefined>)[slot as SlotId]?.(t) ?? {};

/** Give every slot below the loaded skin, for this screen, in the customer's language. */
export function OwnSkin({ view, language, children }: { view: string; language: string; children: ReactNode }): ReactNode {
  const { t } = useI18n();
  const words = wordsIn(t);
  return (
    <SKIN.Provider view={view} language={language} words={words}>
      {children}
    </SKIN.Provider>
  );
}

/**
 * Where the customer is on this side: the quote a link opens (the side's
 * own address, the code after `#`), one of the business's legal pages
 * (`legal/<page>`), or "Cancel a contract" (`cancel`). The address is the
 * whole state: a page opened by its address draws the same as one reached by
 * a link, and the browser's Back goes where it went before.
 *
 * Every path is read under the side's mount (`configBase`), so a later
 * install's `/apps/crm/<slug>/customer/legal/privacy` is its own install's
 * page. The quote's code is remembered for the life of the page, so "Back to
 * your quote" from a legal page opens the same quote again.
 */
import { useSyncExternalStore } from "react";

import { mountBase } from "../lib/mountKey.ts";

/** The legal pages, by the address after `legal/` (and the route id a skin's link names each by). */
export const LEGAL_PAGES = ["legal-notice", "privacy", "terms", "withdrawal"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
export const isLegalPage = (page: unknown): page is LegalPage => typeof page === "string" && (LEGAL_PAGES as readonly string[]).includes(page);

export type Route = { view: "quote" } | { view: "legal"; page: LegalPage } | { view: "cancel" } | { view: "not-found" };

/** The route an address names, under its mount. */
export function routeOf(pathname: string, mount: string): Route {
  const rest = pathname.startsWith(mount) ? pathname.slice(mount.length) : pathname === mount.replace(/\/$/, "") ? "" : null;
  if (rest === null) return { view: "not-found" };
  const parts = rest.split("/").filter((part) => part !== "");
  if (parts.length === 0) return { view: "quote" };
  if (parts.length === 1 && parts[0] === "cancel") return { view: "cancel" };
  if (parts.length === 2 && parts[0] === "legal" && isLegalPage(parts[1])) return { view: "legal", page: parts[1] };
  return { view: "not-found" };
}

/** The address of a route under the mount. */
export function pathOf(route: Exclude<Route, { view: "not-found" }>, mount: string): string {
  if (route.view === "cancel") return `${mount}cancel`;
  if (route.view === "legal") return `${mount}legal/${route.page}`;
  return mount;
}

function bakedBase(): string {
  try {
    return import.meta.env.BASE_URL;
  } catch {
    return "/";
  }
}

/** This page's mount. */
export const mount = (): string => (typeof location === "undefined" ? bakedBase() : mountBase(bakedBase(), location.pathname));

let current: Route = typeof location === "undefined" ? { view: "quote" } : routeOf(location.pathname, mount());
/** The quote this page opened, by its code: kept so a legal page's "Back" opens it again. */
let quoteCode = "";
const listeners = new Set<() => void>();
const changed = (): void => {
  current = routeOf(location.pathname, mount());
  for (const listener of listeners) listener();
};
if (typeof window !== "undefined") window.addEventListener("popstate", changed);

/** Remember the quote's code the page opened. */
export function keepQuoteCode(code: string): void {
  if (code !== "") quoteCode = code;
}

/** Go to a route, as a link would (a new history entry); the quote again with its code. */
export function go(route: Exclude<Route, { view: "not-found" }>): void {
  const path = pathOf(route, mount());
  const hash = route.view === "quote" && quoteCode !== "" ? `#${quoteCode}` : "";
  history.pushState(null, "", `${path}${hash}`);
  changed();
  window.scrollTo(0, 0);
}

/** The address a link to a route carries (for a new tab, or a copied link). */
export const hrefOf = (route: Exclude<Route, { view: "not-found" }>): string => `${pathOf(route, mount())}${route.view === "quote" && quoteCode !== "" ? `#${quoteCode}` : ""}`;

export const useRoute = (): Route =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );

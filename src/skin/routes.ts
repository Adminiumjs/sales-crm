/**
 * The quote page's routes, as a look may name them (N3: from the page's own
 * router, `../customer/route.ts`, not from the manifest). The quote itself is
 * no route: it opens only by the code its link carries. A link may name the
 * legal pages and "Cancel a contract"; anything else follows nowhere.
 */
import { go, hrefOf as pathHref, LEGAL_PAGES } from "../customer/route.ts";

export const ROUTES = [...LEGAL_PAGES, "cancel"] as const;
export type RouteId = (typeof ROUTES)[number];

const isRoute = (to: string): to is RouteId => (ROUTES as readonly string[]).includes(to);

/** What following a route does, or null when it follows nowhere. */
export function routeOf(to: string): (() => void) | null {
  if (!isRoute(to)) return null;
  return to === "cancel" ? () => go({ view: "cancel" }) : () => go({ view: "legal", page: to });
}

export function follow(to: string): void {
  routeOf(to)?.();
}

/** The address a route reads under the side's mount. */
export const hrefOf = (to: RouteId): string => (to === "cancel" ? pathHref({ view: "cancel" }) : pathHref({ view: "legal", page: to }));

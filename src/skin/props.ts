/**
 * THE QUOTE PAGE'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * The Sales CRM's customer side is one quote page reached from the business's
 * e-mail, not a site, so a look draws its frame only: the owner's one line
 * above the header (the announcement), the header and the footer. Each slot
 * is given exactly the props below and nothing else, so a skin sees what the
 * page chooses to show and never the business's rows behind it. The app's
 * own look (`own.tsx`) is the built-in drawing of each, from the same props.
 *
 * What is never a slot, whatever the look:
 *   - the seller: the business's name and address as its legal texts name it,
 *     drawn by the page right under the header so no skin can hide it (W6);
 *   - every screen's own main (the quote, its lines and totals, the answer,
 *     paying; a legal page; "Cancel a contract"): the page's, restyled
 *     through tokens only;
 *   - the press that accepts a quote (the kit's contract button) and every
 *     figure above it;
 *   - the legal band (the legal pages' links, after the footer; the footer's
 *     `legal` is read-only: a skin may repeat them, never replace them).
 *
 * Prop kinds, as the kit names them: text, image (`{ url, alt } | null`, only
 * ever drawn through `src`), route (a route id of the page's, `routes.ts`),
 * target (a route id or a checked `https:`/`mailto:`/`tel:` address). A
 * slot's own words come as `t`, each in the customer's language.
 */
import type { Image, Link as KitLink } from "@adminiumjs/skin-kit";

import type { RouteId } from "./routes.ts";

export type { Image };
export type Link = KitLink<RouteId>;

/** A slot's own words, each in the customer's language. */
type Words<K extends string> = { readonly [k in K]: string };

/** The business as its frame shows it. */
export type Brand = {
  /** The business's name (its legal texts' business, else the install's name); empty while it has none. */
  name: string;
  /** Its first letter, drawn on the accent while it has no logo. */
  mark: string;
  /** Its logo; null while it has none. */
  logo: Image;
  /** The line under its name; null while it has none. */
  tagline: string | null;
};

/** A link the owner typed (the announcement): a route id of the page's, or a checked address. */
export type Target = { label: string; to: string };

/** The page's own controls a look may place in its frame (`hosts.tsx`). */
export const HOSTS = ["language"] as const;
export type HostId = (typeof HOSTS)[number];

export type SlotProps = {
  /** The owner's one line: its words, and a link to one of the page's routes or a checked address. */
  announcement: { text: string; link: Target | null; t: Words<"label"> };
  header: { brand: Brand; t: Words<"quote"> };
  footer: {
    brand: Brand;
    /** "© 2026 Meridian", or null where the owner's own lines take its place. */
    line: string | null;
    /** The owner's own lines (a register entry, opening hours), in the © line's place; none by default. */
    lines: string[];
    /** How to reach the business: its e-mail (`mailto:`) and its phone (`tel:`), each when it has one. */
    contact: Target[];
    /** The legal pages that are written (read-only: the legal band after the footer always draws them). */
    legal: Link[];
    t: Words<"email" | "phone">;
  };
};

export type SlotId = keyof SlotProps;

type PropName<K extends SlotId> = Exclude<keyof SlotProps[K], "t">;

/** Every prop of every slot, by name: the contract (`public/skin-contract.json`) lists the same. */
export const SLOT_PROPS = {
  announcement: ["text", "link"],
  header: ["brand"],
  footer: ["brand", "line", "lines", "contact", "legal"],
} as const satisfies { readonly [K in SlotId]: readonly PropName<K>[] };

type Unlisted = { [K in SlotId]: Exclude<PropName<K>, (typeof SLOT_PROPS)[K][number]> }[SlotId];
export const SLOT_PROPS_COMPLETE: [Unlisted] extends [never] ? true : never = true;

export type SlotInput<K extends SlotId> = Omit<SlotProps[K], "t">;

/** The hosts each slot may place. */
export const SLOT_HOSTS: { readonly [K in SlotId]: readonly HostId[] } = {
  announcement: [],
  header: ["language"],
  footer: ["language"],
};

/** The hosts a slot's drawing must place (each inner list: one of them): the language, in the header. */
export const REQUIRED_HOSTS: { readonly [K in SlotId]?: readonly (readonly HostId[])[] } = {
  header: [["language"]],
};

/** On a rules screen only these slots draw (the frame); the screen's main is the page's own. */
export const RULES_SLOTS: readonly SlotId[] = ["header", "footer"];

/** The screens where a look may draw more than the frame: none. Every screen is a rules screen. */
export const FREE_VIEWS = [] as const;

/** The screens, as the contract names them. */
export const SCREENS = ["quote", "legal", "cancel", "gated", "not-found"] as const;
export type ScreenName = (typeof SCREENS)[number];

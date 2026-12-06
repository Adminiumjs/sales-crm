/**
 * THE BUSINESS'S OWN ACCENT AND LOOK ON THE QUOTE PAGE.
 *
 * The owner may pick a built-in look (`look`: Editorial or Ledger, tokens only, `styles/looks.css`) and type an
 * accent per theme (`accent`, `accent_dark`). The accent is never taken as typed: the skin kit holds it to the grounds
 * of the look worn (`holdOwnerTheme`), so its words keep AA on it and it keeps 3:1 as a fill and a ring; one that
 * cannot be held is left out and the look's own accent stays. Both are written only while the customer side is drawn
 * (the root carries `data-look`, and a small sheet the accent), and never while a business's own skin package is worn:
 * the skin is the look then.
 */
import { holdOwnerTheme, type HeldTheme, type HoldLook } from "@adminiumjs/skin-kit";

import { isLook, LOOKS, OWN_LOOK, type LookId } from "./looks.ts";

export interface OwnerBrand {
  accent: string | null;
  accent_dark: string | null;
}

type Pair = { accent: string; fg: string };

/** The look a held accent is measured against: a built-in one by its id, else the app's own. */
const lookOf = (id: string | null): HoldLook => (isLook(id) ? LOOKS[id] : OWN_LOOK);

/** The owner's accent as held, with the words drawn on it, per theme; null when the owner typed none that holds. */
export function heldAccent(owner: OwnerBrand | null, look: string | null = null): { light: Pair; dark: Pair } | null {
  const base = lookOf(look);
  const held: HeldTheme = holdOwnerTheme(base, { accent: owner?.accent ?? null, accentDark: owner?.accent_dark ?? null });
  if (held.accentPair === null) return null;
  const fg = (theme: "light" | "dark") => held.tokens[theme]["--accent-fg"] ?? base.tokens[theme]["--accent-fg"]!;
  return { light: { accent: held.accentPair.light, fg: fg("light") }, dark: { accent: held.accentPair.dark, fg: fg("dark") } };
}

/** The sheet that writes the held accent over the look's own; null when there is none. Its tint follows it. */
export function brandCss(owner: OwnerBrand | null, look: string | null = null): string | null {
  const pair = heldAccent(owner, look);
  if (pair === null) return null;
  const one = (p: Pair) => `--accent: ${p.accent}; --accent-fg: ${p.fg};`;
  // On the root (every token reads the accent there), more specific than a look's own blocks, so the owner's accent wins.
  return [
    `:root:root:root:root { ${one(pair.light)} }`,
    `@media (prefers-color-scheme: dark) { :root:root:root:root:not([data-theme="light"]) { ${one(pair.dark)} } }`,
    `:root:root:root:root[data-theme="dark"] { ${one(pair.dark)} }`,
  ].join("\n");
}

/** Wear a built-in look and the owner's accent on the page; the returned function takes both off again. */
export function wearBrand(look: string | null, owner: OwnerBrand | null): () => void {
  if (typeof document === "undefined") return () => {};
  const root = document.documentElement;
  const id: LookId | null = isLook(look) ? look : null;
  if (id === null) root.removeAttribute("data-look");
  else root.setAttribute("data-look", id);
  const css = brandCss(owner, id);
  const style = css === null ? null : document.createElement("style");
  if (style !== null) {
    style.dataset["brand"] = "crm";
    style.textContent = css;
    document.head.append(style);
  }
  return () => {
    root.removeAttribute("data-look");
    style?.remove();
  };
}

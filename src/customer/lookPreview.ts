/**
 * THE QUOTE PAGE'S LOOK, PREVIEWED: the staff side's "Quote page" tab (Settings) opens the customer side in a new tab
 * with the admin's unsaved look, line, logo and accent, marked "Preview: not live" (`Frame.tsx`).
 *
 * How the values get there, and why no customer ever sees them, is the skin kit's handshake
 * (`@adminiumjs/skin-kit/preview`): the tab opens at the customer side's own address with a one-time number in its
 * fragment (never sent to a server), asks the window that opened it, and takes values only from that window, only from
 * an origin the served config trusts (the page's own and the Adminium it talks to), only with its number. Each value
 * goes through the same check (`PREVIEW_SHAPE`); the tab then draws them as it draws the saved row, in its own memory
 * only. "Make it live" asks the staff side to save, as its own button does.
 */
import { createPreviewHost, startPreview, type PreviewHost, type PreviewShape, type PreviewTab, type PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { useSyncExternalStore } from "react";

import { isLook, OWN_LOOK_ID, type ServedLook } from "./looks.ts";
import type { SiteSettings } from "./site.ts";

/** The settings the "Quote page" tab changes: the look, the line under the name, the logo and the accent pair. */
export const LOOK_COLUMNS = ["look", "tagline", "logo", "accent", "accent_dark"] as const;
export type LookColumn = (typeof LOOK_COLUMNS)[number];
export type LookValues = { [K in LookColumn]: string | null };

const HEX = /^#[0-9a-fA-F]{6}$/;
const text = (max: number) => (v: string | boolean | null) => v === null || (typeof v === "string" && v.length <= max);
const colour = (v: string | boolean | null) => v === null || v === "" || (typeof v === "string" && HEX.test(v));
const picture = (v: string | boolean | null) => v === null || v === "" || (typeof v === "string" && v.length <= 500 && /^(https:|data:image\/)/.test(v));

/** What a preview may carry, each value checked as the saved row's would be. */
export const PREVIEW_SHAPE: PreviewShape = {
  prefix: "crm-look-preview",
  columns: {
    look: (v) => v === null || v === "" || isLook(v),
    tagline: text(60),
    logo: picture,
    accent: colour,
    accent_dark: colour,
  },
};

/** The values a preview's check takes, the rest left as saved. */
export function checkedLook(values: Readonly<Record<string, string | boolean | null>>): Partial<LookValues> {
  const out: Partial<LookValues> = {};
  for (const column of LOOK_COLUMNS) {
    const value = values[column];
    if (value === undefined || PREVIEW_SHAPE.columns[column]?.(value) !== true) continue;
    out[column] = value === "" ? null : (value as string | null);
  }
  return out;
}

// ── the customer tab ───────────────────────────────────────────────────────

export interface Preview {
  state: "shown" | "saving" | "live" | "failed";
  values: Partial<LookValues>;
}

let preview: Preview | null = null;
const listeners = new Set<() => void>();
const set = (next: Preview | null): void => {
  preview = next;
  for (const listener of listeners) listener();
};
export const usePreview = (): Preview | null =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => preview,
    () => null,
  );

/** The saved settings with a preview's values over them, in this tab only. */
export const previewed = (settings: SiteSettings, shown: Preview | null): SiteSettings => (shown === null ? settings : { ...settings, ...shown.values });

/**
 * The look the page wears, before any skin package: a preview tab's unsaved one while it carries one (the owner's,
 * in this tab), else the one the served config names for this page load (a preview or throwaway server's), else the
 * saved choice. The app's own is null.
 */
export function lookWorn(saved: SiteSettings, shown: Preview | null, served: ServedLook | null = null): string | null {
  if (shown !== null && "look" in shown.values) return shown.values.look ?? null;
  if (served !== null) return served === OWN_LOOK_ID ? null : served;
  return saved.look;
}

let tab: PreviewTab | null = null;

/** The fragment as the page opened: the page's own router rewrites the address, and the preview must outlive that. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.hash;

/**
 * Listen for the staff side's values when this tab is a preview it opened; nothing at all otherwise. `origins` are the
 * page's own and the Adminium's it talks to, from the served config, never from the address.
 */
export function startLookPreview(origins: readonly string[], win?: PreviewWindow, hash: string = win === undefined ? OPENED_WITH : win.location.hash): boolean {
  tab?.stop();
  tab = startPreview(
    PREVIEW_SHAPE,
    {
      origins,
      onValues: (values) => set({ state: preview?.state === "saving" ? "saving" : "shown", values: checkedLook(values.settings) }),
      onSaved: (ok) => {
        if (preview !== null) set({ ...preview, state: ok ? "live" : "failed" });
      },
    },
    win,
    hash,
  );
  return tab !== null;
}

/** "Make it live": the staff side saves the values as its own button does, and says so. */
export function askMakeLive(): void {
  if (preview === null) return;
  set({ ...preview, state: "saving" });
  tab?.askLive();
}

/** "Close preview": the tab closes. */
export function closePreview(): void {
  window.close();
}

/** Tests and the stage: show a preview's values in place. */
export function showPreview(values: Readonly<Record<string, string | boolean | null>>): void {
  set({ state: "shown", values: checkedLook(values) });
}

// ── the staff side ─────────────────────────────────────────────────────────

/** The customer side beside this staff side: the same install's customer mount (`…/staff/` → `…/customer/`). */
export function customerAddress(pathname: string, origin: string): string {
  const at = pathname.lastIndexOf("/staff/");
  const base = at === -1 ? "/" : `${pathname.slice(0, at)}/customer/`;
  return `${origin}${base}`;
}

/** The staff side of the handshake: answer the preview tabs this page opened, with the values the screen holds now. */
export function lookHost(values: () => LookValues, makeLive: () => Promise<boolean>): PreviewHost {
  return createPreviewHost(PREVIEW_SHAPE, {
    shopOrigin: window.location.origin,
    values: () => ({ settings: { ...values() }, lists: {} }),
    makeLive,
  });
}

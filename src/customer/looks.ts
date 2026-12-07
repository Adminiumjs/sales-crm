/**
 * The quote page's built-in looks, as the skin kit holds an owner's accent to them (`brand.ts`): each look's grounds,
 * texts and tones per theme, and its own accent pair. The values are `styles/looks.css`'s and the app's own
 * (`styles/tokens.css` under `styles/customer-tokens.css`); `looks.test.ts` holds them equal.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";

/** The looks a business may pick, beside the app's own (no `data-look`). */
export const LOOK_IDS = ["editorial", "ledger"] as const;
export type LookId = (typeof LOOK_IDS)[number];

export const isLook = (value: unknown): value is LookId => typeof value === "string" && (LOOK_IDS as readonly string[]).includes(value);

/**
 * The app's own look, as a served config names it: the saved setting holds it as no value at all (`look` null), so a
 * preview or throwaway server that wants it shown over a saved Editorial or Ledger names it `own`.
 */
export const OWN_LOOK_ID = "own";

/** A look a served config may name (`look`, plan 86 K2): the app's own, or a built-in one by its stored id. */
export type ServedLook = typeof OWN_LOOK_ID | LookId;

/** The served config's `look`: one the page offers, or nothing (an unknown id, a non-string or "" is passed over). */
export const servedLookOf = (value: unknown): ServedLook | null => (value === OWN_LOOK_ID || isLook(value) ? value : null);

/** The app's own colours, light and dark, as the customer build's sheets set them. */
export const OWN_LOOK: HoldLook = {
  "tokens": {
    "light": {
      "--bg": "#f6f6f8",
      "--surface": "#ffffff",
      "--surface-2": "#fafafa",
      "--surface-3": "#f1f1f4",
      "--border-control": "#84848f",
      "--fg": "#191920",
      "--fg-muted": "#4a4a54",
      "--fg-subtle": "#5a5a65",
      "--accent-fg": "#ffffff",
      "--accent-2": "#4f46e5",
      "--accent-2-fg": "#ffffff",
      "--pos": "#0b7d59",
      "--warn": "#a95800",
      "--danger": "#cf273c",
      "--info": "#1c59e0"
    },
    "dark": {
      "--bg": "#0a0a0d",
      "--surface": "#141419",
      "--surface-2": "#1a1a20",
      "--surface-3": "#24242c",
      "--border-control": "#8b8b96",
      "--fg": "#f4f4f6",
      "--fg-muted": "#b7b7c3",
      "--fg-subtle": "#a1a1ad",
      "--accent-fg": "#0f0f14",
      "--accent-2": "#99a5ff",
      "--accent-2-fg": "#0f0f14",
      "--pos": "#3ecf8e",
      "--warn": "#e0a458",
      "--danger": "#ff6b6b",
      "--info": "#6ea8ff"
    }
  },
  "accent": {
    "light": "#4f46e5",
    "dark": "#99a5ff"
  }
};

export const LOOKS: Record<LookId, HoldLook> = {
  "editorial": {
    "tokens": {
      "light": {
        "--bg": "#f4f0e8",
        "--surface": "#fbf9f4",
        "--surface-2": "#f7f3ec",
        "--surface-3": "#ebe5d9",
        "--border-control": "#8c8270",
        "--fg": "#17150f",
        "--fg-muted": "#47423a",
        "--fg-subtle": "#57513f",
        "--accent-fg": "#ffffff",
        "--accent-2": "#1f3a5f",
        "--accent-2-fg": "#ffffff",
        "--pos": "#0a6b4c",
        "--warn": "#8c4a00",
        "--danger": "#b01e32",
        "--info": "#1a52cc"
      },
      "dark": {
        "--bg": "#12110e",
        "--surface": "#1a1915",
        "--surface-2": "#211f1a",
        "--surface-3": "#2b2822",
        "--border-control": "#8d8676",
        "--fg": "#f2eee4",
        "--fg-muted": "#c8c1b2",
        "--fg-subtle": "#ada596",
        "--accent-fg": "#17150f",
        "--accent-2": "#a9c2e3",
        "--accent-2-fg": "#12110e",
        "--pos": "#3ecf8e",
        "--warn": "#e0a458",
        "--danger": "#ff6b6b",
        "--info": "#6ea8ff"
      }
    },
    "accent": {
      "light": "#8a1d14",
      "dark": "#f2a091"
    }
  },
  "ledger": {
    "tokens": {
      "light": {
        "--bg": "#f6f1e3",
        "--surface": "#fffcf3",
        "--surface-2": "#faf5e8",
        "--surface-3": "#eee6d1",
        "--border-control": "#7a6f55",
        "--fg": "#1a1e18",
        "--fg-muted": "#454a40",
        "--fg-subtle": "#555a4e",
        "--accent-fg": "#fffcf3",
        "--accent-2": "#a8822a",
        "--accent-2-fg": "#1a1e18",
        "--pos": "#22663a",
        "--warn": "#875000",
        "--danger": "#a3261d",
        "--info": "#1f5590"
      },
      "dark": {
        "--bg": "#11140f",
        "--surface": "#181c16",
        "--surface-2": "#1e231b",
        "--surface-3": "#282e24",
        "--border-control": "#8e9a82",
        "--fg": "#f1ecdd",
        "--fg-muted": "#cdc6b3",
        "--fg-subtle": "#b3ac98",
        "--accent-fg": "#10140e",
        "--accent-2": "#d6b25a",
        "--accent-2-fg": "#11140f",
        "--pos": "#6cc78f",
        "--warn": "#e3ac5c",
        "--danger": "#ff8a7a",
        "--info": "#8ab8f0"
      }
    },
    "accent": {
      "light": "#1d553a",
      "dark": "#82c9a1"
    }
  }
};

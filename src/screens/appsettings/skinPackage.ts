/**
 * THE BUSINESS'S OWN SKIN PACKAGE, AS ITS CUSTOMERS' QUOTE PAGE WEARS IT: what Settings › Quote page says over the
 * look it offers (`QuotePage.tsx`). Read the way a customer's page reads it, from the customer `surface-config.json`
 * beside this staff side: its `skin` entry, the name from the package's own `skin.json`, and whether the server's admin
 * chose it for every install (`set: "server"`, Studio's every-install switch). Staff only; nothing here is saved.
 */
import type { StaffSession } from "../../staffSession.ts";

/** The package worn, by its name; `server` when the server's admin chose it for every install. */
export type WornPackage = { name: string; server: boolean };

const textOf = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

/**
 * The package the quote page wears, or null for none (or nothing could be read). `customerAt` is the customer side's
 * mount beside this staff side (`…/customer/`).
 */
export async function readSkinPackage(customerAt: string, fetchImpl: typeof fetch = fetch): Promise<WornPackage | null> {
  try {
    const res = await fetchImpl(`${customerAt}surface-config.json`, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return null;
    const skin = ((await res.json()) as { skin?: unknown }).skin;
    if (skin === null || typeof skin !== "object") return null;
    const entry = skin as { key?: unknown; set?: unknown; base?: unknown; data?: { path?: unknown } };
    const key = textOf(entry.key);
    if (key === null) return null;
    return { name: (await nameOf(entry.base, entry.data?.path, customerAt, fetchImpl)) ?? key, server: entry.set === "server" };
  } catch {
    return null;
  }
}

/** The package's own name, from its `skin.json` on this origin; null when it can't be read (the key stands in). */
async function nameOf(base: unknown, path: unknown, customerAt: string, fetchImpl: typeof fetch): Promise<string | null> {
  const at = textOf(base);
  const file = textOf(path);
  if (at === null || file === null) return null;
  try {
    const res = await fetchImpl(new URL(`${at}${file}`, customerAt).href, { credentials: "same-origin" });
    if (!res.ok) return null;
    return textOf(((await res.json()) as { name?: unknown }).name);
  } catch {
    return null;
  }
}

/**
 * Whether this person may open Studio's Skins: Adminium's bootstrap lists `manifests.manage` in their system actions.
 * Anything unread (an older server, a refusal) is no. Discovery only: Studio checks the grant itself.
 */
export async function mayOpenStudioSkins(session: Pick<StaffSession, "call">): Promise<boolean> {
  try {
    const boot = await session.call<{ data?: { systemActions?: unknown } }>("GET", "/bootstrap");
    const actions = boot?.data?.systemActions;
    return Array.isArray(actions) && actions.includes("manifests.manage");
  } catch {
    return false;
  }
}

/**
 * WHICH CONNECTION a hosted STAFF surface reads.
 *
 * ─── Why this has to be asked at all ─────────────────────────────────────────
 *
 * A CUSTOMER surface never had to: its publishable key names a scope, and a
 * scope names a connection (`NOT NULL` since meta wave 0014). The STAFF side has
 * no key BY DESIGN — it reads through the operator's own session — and that key
 * was also the thing carrying the identity. Nothing replaced it, so the app
 * inferred its database from "the only connection serving". Correct on the
 * single-connection instance nearly every install is; silently wrong on any
 * other, where the app reads somebody else's database and reports it as a pile
 * of absent tables.
 *
 * Adminium now serves the answer beside the bundle, and this reads it.
 *
 * ─── Why its own module, and not `publicConfig.ts` ───────────────────────────
 *
 * It shares a URL with the customer-side config and nothing else: no key, no
 * base URL, no resolution order. Keeping it there would also have dragged that
 * synced file — and the whole served-KEY mechanism it carries — into repos that
 * have not adopted it, which is a different task wearing this one's clothes.
 *
 * ─── `null` is a complete answer ─────────────────────────────────────────────
 *
 * An unbound surface returns it, and so does every Adminium older than the
 * binding. It means "keep inferring", never "something failed", so this never
 * blocks boot.
 */

import { setAppName } from "./i18n/ambient.ts";
import { setServedWords } from "./i18n/served.ts";
import { HOSTED, SURFACE_SIDE } from "./surface.ts";

/**
 * Where to ask for the config document: the app's own mount, instance included.
 *
 * The baked base names the app and side (`/apps/clients/staff/`); an instance
 * inserts a slug before the side. Anything else — a mapped domain serving the
 * app at `/` — keeps the baked form, because `/apps/…` is served regardless of
 * host and `/surface-config.json` is not.
 */
export function configBase(bakedBase: string, pathname: string): string {
  const baked = bakedBase.endsWith("/") ? bakedBase : `${bakedBase}/`;
  const b = baked.split("/").filter((p) => p !== "");
  if (b.length !== 3 || b[0] !== "apps") return baked;
  const [, appKey, side] = b;
  const parts = pathname.split("/").filter((p) => p !== "");
  const [root, app, slug, foundSide] = parts;

  // The app's own mount, or a deep link under it.
  if (root === "apps" && app === appKey && slug === side) return baked;

  // An instance mount: the slug sits before the side.
  if (
    parts.length >= 4 &&
    root === "apps" &&
    app === appKey &&
    foundSide === side &&
    slug !== undefined &&
    slug !== "staff" &&
    slug !== "customer"
  ) {
    return `/apps/${appKey}/${slug}/${side}/`;
  }

  /*
   * A MAPPED DOMAIN, which serves the app at `/`. Its config lives at `/` too,
   * and it is the only thing that can say which instance the host is for — the
   * bundle never sees the domain map. This used to return the baked `/apps/…`
   * form because nothing answered at the root; now something does, and asking
   * the baked form here would pin every mapped host to the app's own database.
   */
  if (root !== "apps") return "/";

  return baked;
}

/**
 * Everything the staff config says, for a till that boots from it alone.
 *
 * Adminium serves it to the signed-in person: which database the app is in,
 * its real table names (short → real, for an app whose tables carry a
 * prefix), the venue's zone and currency, the app's settings values, who is
 * signed in, and the token their writes carry. With it the screens need
 * neither the dashboard's bootstrap nor its connections list — which a
 * screens-only cashier may not read.
 */
export interface StaffConfig {
  connectionId: string | null;
  /**
   * Which install of the app this side is (one app can be installed on
   * several databases). Every Adminium call carries it as
   * `X-Adminium-Install`; null from an Adminium too old to say.
   */
  installId: string | null;
  appName: string | null;
  tables: Record<string, string>;
  settings: Record<string, unknown>;
  timezone: string | null;
  timezoneSource: string | null;
  serverTimezone: string | null;
  currency: string | null;
  /**
   * The server's clock when the config was answered (ISO): a screen keeps
   * the difference and builds "today" from it, never from the browser's
   * clock. Absent from servers up to 0.3.4 (and from older copies of this file).
   */
  now?: string | null;
  user: { id: string; name: string; email: string } | null;
  csrfToken: string | null;
  /**
   * The app's staff-bound browser keys this person may use, by purpose (a
   * kiosk's). Empty for everyone else. A key opens nothing without this same
   * person's sign-in beside it, so it is a handle, not a credential.
   */
  publicKeys: Record<string, string>;
  /**
   * What this person may do with the app's own tables (by short name) and the
   * app's roles they hold — so a screen can leave out a button whose write
   * would be refused. Null from a server that does not say: then every button
   * shows, and the server refuses what it refuses.
   */
  access: StaffAccess | null;
  /**
   * The add-ons attached to this app and switched on, by key: the version, and
   * the settings the add-on marks for a browser (never a secret). Empty when
   * none is attached, or from a server that does not say — then a feature that
   * needs one stays off.
   */
  addOns: Record<string, StaffAddOn>;
  /**
   * The app's tables (by short name) another installed app uses too, with
   * those apps' keys: a menu shared with the till. Empty when none is, or from
   * a server up to 0.3.7, which does not say.
   */
  sharedTables: Record<string, string[]>;
  /**
   * The app's parts, each on or off, for an app that is made of parts: a
   * screen of a part that is off is left out of the menu. Null from an app
   * with no parts, or a server that does not say: then nothing is left out.
   */
  modules?: Record<string, boolean> | null;
  /**
   * The language the signed-in person chose in Adminium, and its direction.
   * Null from a server that does not say: the app then keeps its own choice.
   */
  locale?: string | null;
  dir?: "ltr" | "rtl" | null;
  /**
   * Where Adminium's own larger parts are (the board, the map, the import,
   * the text box that mentions people): see `kitParts.ts`. Null from an
   * Adminium with no kit, or one older than it: a screen then says the part
   * is not available here.
   */
  kit?: StaffKit | null;
  /** Whether maps are on in this Adminium, and where its map server is. Null from a server that does not say. */
  maps?: StaffMaps | null;
  /**
   * Whether this app takes payments, and what this person may do with them:
   * `on` — someone who manages payments switched the app on; `online` —
   * customers can pay online right now; `test` — this person is rehearsing;
   * `refund` — they may give money back. Null from a server that does not
   * say: then the screens read as they did before payments.
   */
  payments?: StaffPayments | null;
}

export interface StaffPayments {
  on: boolean;
  online: boolean;
  test: boolean;
  refund: boolean;
}

/** `payments` as the server sent it; null when it sent none. */
function paymentsOf(value: unknown): StaffPayments | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  return { on: doc.on === true, online: doc.online === true, test: doc.test === true, refund: doc.refund === true };
}

export interface StaffKit {
  /** The number of the mount call's contract. */
  contract: number;
  /** The file to import. Its name changes with every version of Adminium: never kept. */
  entry: string;
  styles: string[];
}

export interface StaffMaps {
  enabled: boolean;
  server: string | null;
  /** Whether routes along roads can be asked. */
  routing: boolean;
}

/** `kit` as the server sent it; null when it sent none, or one with no address to import. */
function kitOf(value: unknown): StaffKit | null {
  const doc = record(value);
  const entry = text(doc.entry);
  if (entry === null || typeof doc.contract !== "number") return null;
  const styles = Array.isArray(doc.styles) ? doc.styles.filter((one): one is string => typeof one === "string" && one !== "") : typeof doc.styles === "string" && doc.styles !== "" ? [doc.styles] : [];
  return { contract: doc.contract, entry, styles };
}

function mapsOf(value: unknown): StaffMaps | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  return { enabled: doc.enabled === true, server: text(doc.server), routing: doc.routing === true || text(doc.routing) !== null };
}

export interface StaffAddOn {
  version: string | null;
  settings: Record<string, unknown>;
  /**
   * The add-on's own tables, by its short name, as they are really named in
   * this install (`items` → `inventory_items`). Absent when it keeps none, or
   * from a server that does not say. What the person may do with each is in
   * `access`, by the real name.
   */
  tables?: Record<string, string>;
}

export type TableAction = "read" | "create" | "update" | "delete";
export interface StaffAccess {
  tables: Record<string, TableAction[]>;
  roles: { slug: string; name: string }[];
}

const ACTIONS: readonly TableAction[] = ["read", "create", "update", "delete"];

/** `access` as the server sent it, keeping only what it means; null when it sent none. */
function accessOf(value: unknown): StaffAccess | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  const tables: Record<string, TableAction[]> = {};
  for (const [ref, actions] of Object.entries(record(doc.tables))) {
    if (!Array.isArray(actions)) continue;
    tables[ref] = ACTIONS.filter((action) => actions.includes(action));
  }
  const roles = (Array.isArray(doc.roles) ? doc.roles : []).flatMap((role) => {
    const r = record(role);
    const slug = text(r.slug);
    return slug === null ? [] : [{ slug, name: text(r.name) ?? slug }];
  });
  return { tables, roles };
}

type StaffConfigOptions = {
  hostedStaff?: boolean;
  base?: string;
  pathname?: string;
  fetchImpl?: typeof fetch;
};

const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/** The attached add-ons as the server lists them; anything else is dropped rather than guessed at. */
function addOnsOf(value: unknown): Record<string, StaffAddOn> {
  const out: Record<string, StaffAddOn> = {};
  for (const [key, entry] of Object.entries(record(value))) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const e = entry as Record<string, unknown>;
    const tables = Object.fromEntries(Object.entries(record(e.tables)).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== ""));
    out[key] = { version: text(e.version), settings: record(e.settings), ...(Object.keys(tables).length === 0 ? {} : { tables }) };
  }
  return out;
}

/** The whole staff config, or null outside a hosted staff build or when none answers. */
export async function loadStaffConfig(opts: StaffConfigOptions = {}): Promise<StaffConfig | null> {
  const hostedStaff = opts.hostedStaff ?? (HOSTED && SURFACE_SIDE === "staff");
  if (!hostedStaff) return null;
  const base =
    opts.base ??
    configBase(import.meta.env.BASE_URL, opts.pathname ?? window.location.pathname);
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${base}surface-config.json`, { cache: "no-store" });
    if (!res.ok) return null;
    const doc: unknown = await res.json();
    if (doc === null || typeof doc !== "object") return null;
    const d = doc as Record<string, unknown>;
    setAppName(d.appName as string | null | undefined);
    // Where the words people changed are read, and the server's own languages (Adminium 0.3.99).
    setServedWords(d, "staff");
    const user = record(d.user);
    return {
      connectionId: text(d.connectionId),
      installId: text(d.installId),
      appName: text(d.appName),
      tables: Object.fromEntries(
        Object.entries(record(d.tables)).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
      ),
      settings: record(d.settings),
      timezone: text(d.timezone),
      timezoneSource: text(d.timezoneSource),
      serverTimezone: text(d.serverTimezone),
      currency: text(d.currency),
      now: text(d.now),
      user:
        text(user.id) === null
          ? null
          : { id: String(user.id), name: text(user.name) ?? "", email: text(user.email) ?? "" },
      csrfToken: text(d.csrfToken),
      publicKeys: Object.fromEntries(
        Object.entries(record(d.publicKeys)).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== ""),
      ),
      access: accessOf(d.access),
      addOns: addOnsOf(d.addOns),
      modules:
        d.modules !== null && typeof d.modules === "object" && !Array.isArray(d.modules)
          ? Object.fromEntries(Object.entries(d.modules as Record<string, unknown>).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"))
          : null,
      locale: text(d.locale),
      dir: d.dir === "rtl" || d.dir === "ltr" ? d.dir : null,
      kit: kitOf(d.kit),
      maps: mapsOf(d.maps),
      payments: paymentsOf(d.payments),
      sharedTables: Object.fromEntries(
        Object.entries(record(d.sharedTables))
          .map(([ref, keys]) => [ref, Array.isArray(keys) ? keys.filter((k): k is string => typeof k === "string") : []] as const)
          .filter(([, keys]) => keys.length > 0),
      ),
    };
  } catch {
    // An older server answers this path with the SPA index (HTML).
    return null;
  }
}

export async function resolveStaffConnectionId(
  opts: StaffConfigOptions = {},
): Promise<string | null> {
  const hostedStaff = opts.hostedStaff ?? (HOSTED && SURFACE_SIDE === "staff");
  if (!hostedStaff) return null;

  /*
   * Built from `BASE_URL`, never a relative `./surface-config.json`: a relative
   * fetch resolves against the DOCUMENT url, so any deep screen would ask for
   * the wrong path.
   *
   * NOT `surfaceBase()`, which answers a different question. That one gives the
   * base for NAVIGATION, and on a mapped domain it is `/` — where no config
   * document is served. This asks the `/apps/…` form, which every instance
   * answers and which is host-agnostic, so a mapped domain keeps working.
   */
  const base =
    opts.base ??
    configBase(import.meta.env.BASE_URL, opts.pathname ?? window.location.pathname);
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    const res = await doFetch(`${base}surface-config.json`, { cache: "no-store" });
    if (!res.ok) return null;
    const doc: unknown = await res.json();
    if (doc === null || typeof doc !== "object") return null;
    // The same document carries what the operator called this app. Set here
    // rather than returned, because it has nothing to do with this function's
    // question and every caller would otherwise have to thread it through.
    setAppName((doc as { appName?: unknown }).appName as string | null | undefined);
    setServedWords(doc, "staff");
    const id = (doc as { connectionId?: unknown }).connectionId;
    return typeof id === "string" && id !== "" ? id : null;
  } catch {
    // An older server answers this path with the SPA index (HTML), which throws
    // in `json()`. Indistinguishable from unbound, and treated as such.
    return null;
  }
}

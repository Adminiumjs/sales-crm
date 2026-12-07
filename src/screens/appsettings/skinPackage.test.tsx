/**
 * SETTINGS › QUOTE PAGE, A SKIN PACKAGE WORN: the package read the way a customer's page reads it, whether this person
 * may open Studio's Skins, and the note's three states (none; worn, with or without the link; chosen by the server).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import { SkinPackageNote } from "./QuotePage.tsx";
import { mayOpenStudioSkins, readSkinPackage, type WornPackage } from "./skinPackage.ts";

const AT = "https://crm.example/apps/crm/customer/";
const ENTRY = { key: "local-fernlight-skin", version: "1.0.0", contract: "1.1", kit: "1.2", base: "/apps/crm/customer/_skin/abc/", files: {}, data: { path: "skin.json", integrity: "sha384-x" } };

/** A fetch that answers these addresses with these documents, and 404 for any other; it keeps what was asked. */
function serve(docs: Record<string, unknown>): { fetchImpl: typeof fetch; asked: string[] } {
  const asked: string[] = [];
  const fetchImpl = ((input: RequestInfo | URL) => {
    const url = String(input);
    asked.push(url);
    return Promise.resolve(url in docs ? new Response(JSON.stringify(docs[url]), { status: 200 }) : new Response("", { status: 404 }));
  }) as typeof fetch;
  return { fetchImpl, asked };
}

const note = (pkg: WornPackage | null, look: string, studio: boolean): string =>
  renderToStaticMarkup(
    <I18nProvider person="en-US">
      <SkinPackageNote pkg={pkg} look={look} studio={studio} />
    </I18nProvider>,
  );

describe("the skin package the quote page wears", () => {
  it("is none without a skin entry, or when the config can't be read", async () => {
    expect(await readSkinPackage(AT, serve({ [`${AT}surface-config.json`]: { publishableKey: "pk" } }).fetchImpl)).toBeNull();
    expect(await readSkinPackage(AT, serve({ [`${AT}surface-config.json`]: { skin: null } }).fetchImpl)).toBeNull();
    expect(await readSkinPackage(AT, serve({}).fetchImpl)).toBeNull();
    expect(await readSkinPackage(AT, (() => Promise.reject(new Error("offline"))) as typeof fetch)).toBeNull();
  });

  it("is named by its own skin.json, else by its key; set by the server only when the entry says so", async () => {
    const named = serve({ [`${AT}surface-config.json`]: { skin: ENTRY }, "https://crm.example/apps/crm/customer/_skin/abc/skin.json": { name: "Fernlight" } });
    expect(await readSkinPackage(AT, named.fetchImpl)).toEqual({ name: "Fernlight", server: false });
    expect(named.asked).toEqual([`${AT}surface-config.json`, "https://crm.example/apps/crm/customer/_skin/abc/skin.json"]);
    expect(await readSkinPackage(AT, serve({ [`${AT}surface-config.json`]: { skin: ENTRY } }).fetchImpl)).toEqual({ name: "local-fernlight-skin", server: false });
    expect(await readSkinPackage(AT, serve({ [`${AT}surface-config.json`]: { skin: { ...ENTRY, set: "server" } } }).fetchImpl)).toEqual({ name: "local-fernlight-skin", server: true });
    expect(await readSkinPackage(AT, serve({ [`${AT}surface-config.json`]: { skin: { ...ENTRY, set: "install" } } }).fetchImpl)).toEqual({ name: "local-fernlight-skin", server: false });
  });
});

describe("whether this person may open Studio's Skins", () => {
  const session = (reply: unknown, fails = false) => ({ call: <T,>() => (fails ? Promise.reject(new Error("403")) : Promise.resolve(reply as T)) });
  it("is yes only when the bootstrap lists manifests.manage; anything unread is no", async () => {
    expect(await mayOpenStudioSkins(session({ data: { systemActions: ["texts.read", "manifests.manage"] } }))).toBe(true);
    expect(await mayOpenStudioSkins(session({ data: { systemActions: ["texts.read"] } }))).toBe(false);
    expect(await mayOpenStudioSkins(session({ data: {} }))).toBe(false);
    expect(await mayOpenStudioSkins(session(null, true))).toBe(false);
  });
});

describe("the note over the look", () => {
  it("says nothing while no package is worn", () => {
    expect(note(null, "", true)).toBe("");
  });

  it("says a package is worn over the look picked, chosen in Studio › Skins, and links there only for who may open it", () => {
    const pkg = { name: "Fernlight", server: false };
    const plain = note(pkg, "ledger", false);
    expect(plain).toContain("Your own skin package is worn over Ledger: Fernlight. Its layout is the package&#x27;s; your colours and corners still apply, and its own faces stay. It is chosen in Studio › Skins.");
    expect(plain).not.toContain("href=");
    expect(plain).not.toContain('data-set="server"');
    expect(note(pkg, "", false)).toContain("worn over the app&#x27;s own look: Fernlight.");
    const linked = note(pkg, "editorial", true);
    expect(linked).toContain("worn over Editorial: Fernlight.");
    expect(linked).toContain('href="/studio/add-ons#skins" target="_blank" rel="noopener"');
    expect(linked).toContain(">Open Studio › Skins</a>");
  });

  it("says the server's admin chose it for every business, and that only someone who manages Studio can change it", () => {
    const server = note({ name: "Fernlight", server: true }, "", false);
    expect(server).toContain('data-set="server"');
    expect(server).toContain("Fernlight was chosen by the server&#x27;s admin for every business, over the app&#x27;s own look. Its layout is the package&#x27;s; your colours and corners still apply. Only someone who manages Studio can change it.");
    expect(server).not.toContain("href=");
    expect(note({ name: "Fernlight", server: true }, "", true)).toContain('href="/studio/add-ons#skins"');
  });
});

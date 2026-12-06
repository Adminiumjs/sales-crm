import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { configBase } from "../staffConnection.ts";
import { mountBase, mountKey, mountSuffix } from "./mountKey.ts";

const BAKED = "/apps/crm/customer/";
const at = (pathname: string, baked = BAKED) => mountKey("sales-crm-locale", mountBase(baked, pathname));

describe("a storage key per install of the Sales CRM's pages", () => {
  it("keeps the old key on the bare mount, so what people chose survives the update", () => {
    expect(at("/apps/crm/customer/")).toBe("sales-crm-locale");
    expect(at("/apps/crm/customer/legal/privacy")).toBe("sales-crm-locale");
  });
  it("gives a later install's mount its own key, deep links included", () => {
    expect(at("/apps/crm/ashgrove/customer/")).toBe("sales-crm-locale:ashgrove");
    expect(at("/apps/crm/ashgrove/customer/legal/privacy")).toBe("sales-crm-locale:ashgrove");
    expect(at("/apps/crm/harbour/customer/")).not.toBe(at("/apps/crm/ashgrove/customer/"));
  });
  it("keeps the bare key on a mapped domain, for the demo and a standalone build", () => {
    expect(at("/legal/privacy")).toBe("sales-crm-locale");
    expect(at("/stage/", "/stage/")).toBe("sales-crm-locale");
    expect(mountSuffix("/")).toBe("");
  });
  it("finds the same install as the staff side's configBase, on every kind of path", () => {
    const paths = ["/", "/legal/privacy", "/apps/crm/customer/", "/apps/crm/customer/legal/privacy", "/apps/crm/ashgrove/customer/", "/apps/crm/ashgrove/staff/", "/apps/crm/staff/customer/", "/apps/other/ashgrove/customer/"];
    for (const baked of [BAKED, "/apps/crm/staff/", "/stage/", "/"]) {
      for (const path of paths) expect(mountSuffix(mountBase(baked, path)), `${baked} at ${path}`).toBe(mountSuffix(configBase(baked, path)));
    }
  });
});

describe("every key the app keeps in the browser", () => {
  // The language, the staff side's theme, the quote a tab went to pay for: each install's own. A key written as a
  // bare literal would be shared by every install on the host.
  it("is made by mountKey, never written bare", () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const keys: string[] = [];
    const bare: string[] = [];
    for (const f of files) {
      const src = readFileSync(join(root, f), "utf8");
      for (const m of src.matchAll(/(mountKey\(\s*)?"(sales-crm-locale|sales-crm-theme|crm-quote-paying)"/g)) (m[1] === undefined ? bare : keys).push(`${f}: ${m[2]!}`);
    }
    expect(bare).toEqual([]);
    expect(keys.map((k) => k.split(": ")[1]).sort()).toEqual(["crm-quote-paying", "sales-crm-locale", "sales-crm-locale", "sales-crm-theme"]);
  });
});

/**
 * The words people changed in Adminium, read over the app's own.
 *
 * A side's config names where the changed words are and which languages the
 * server offers. The page then offers those languages (a language the server
 * added included, which a person's own setting may now name), reads the
 * changed words of this side's parts once per language, lays them over the
 * shipped ones, falls back to English for a word nobody wrote, and never shows
 * a key. Plural forms are the language's own, as `Intl` names them. Nothing
 * named, nothing changes and nothing is asked.
 */
import { BUTTON_WORDS, kitSetIn, WITHDRAWAL_BUTTONS } from "@adminiumjs/legal-kit";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { acceptWords } from "../customer/law.tsx";
import { tOr } from "./ambient.ts";
import { createT, I18nProvider, lookUp, openingLocale, pluralForm, pluralOrder, useI18n } from "./index.tsx";
import { isLocaleTag, nativeName, offeredTags, resolveLocale } from "./locales.ts";
import { MESSAGES } from "./messages/index.ts";
import { changedWords, partsOfSide, servedLanguages, setServedWords } from "./served.ts";

const SWAHILI = { tag: "sw-KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] };
const ENGLISH = { tag: "en-US", name: "English (US)", dir: "ltr", plurals: ["one", "other"] };

/** A server answering `_words/<part>/<tag>.json` from a table, counting what it was asked. */
function server(table: Record<string, Record<string, string>>) {
  const asked: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    const at = String(url);
    asked.push(at);
    const m = /_words\/([a-z]+)\/([^/?]+)\.json/.exec(at);
    const words = m === null ? undefined : table[`${m[1]}/${decodeURIComponent(m[2]!)}`];
    return words === undefined ? new Response("<!doctype html>", { status: 404 }) : Response.json(words);
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}

afterEach(() => {
  setServedWords(null);
  vi.unstubAllGlobals();
});

describe("the config", () => {
  it("names nothing on an older server: the app's own eight languages, no words asked", async () => {
    setServedWords({ appName: "Meridian" });
    expect(servedLanguages()).toBeNull();
    expect(offeredTags()).toEqual(["en-US", "de-DE", "fr-FR", "cs-CZ", "da-DK", "zh-CN", "zh-TW", "ar-EG"]);
    const { fetchImpl, asked } = server({});
    expect(await changedWords("de-DE", { side: "staff", fetchImpl })).toEqual({ screens: {}, legal: {} });
    expect(asked).toEqual([]);
  });

  it("offers the server's languages in its order, with its name and direction, and drops a broken entry", () => {
    setServedWords({ languages: [ENGLISH, { tag: "sw_KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] }, { tag: 7 }, { tag: "de-DE", name: "Deutsch" }, { tag: "sw-KE" }] });
    expect(offeredTags()).toEqual(["en-US", "sw-KE", "de-DE"]);
    expect(nativeName("sw-KE")).toBe("Kiswahili");
    expect(isLocaleTag("sw-KE")).toBe(true);
    expect(isLocaleTag("fr-FR")).toBe(false);
    expect(resolveLocale(["sw"])).toBe("sw-KE");
    expect(resolveLocale(["fr-FR"])).toBe("en-US");
  });

  it("opens in the language a person chose in Adminium once the server offers it, whatever its spelling", () => {
    expect(openingLocale("sw_KE")).not.toBe("sw-KE");
    setServedWords({ languages: [ENGLISH, SWAHILI] });
    expect(openingLocale("sw_KE")).toBe("sw-KE");
    expect(openingLocale("de-DE")).not.toBe("de-DE");
  });

  it("serves the staff screens their staff and shared parts, the quote page its customer and shared parts", () => {
    expect(partsOfSide("staff")).toEqual(["staff", "shared"]);
    expect(partsOfSide("customer")).toEqual(["customer", "shared"]);
    expect(partsOfSide(null)).toEqual([]);
  });

  it("asks each part of a language once, with the version, and takes a failed ask as no change", async () => {
    setServedWords({ translations: { v: 4, base: "/apps/crm/staff/_words" } });
    const { fetchImpl, asked } = server({ "staff/de-DE": { "cw.day.title": "Heute bei mir" }, "legal/de-DE": { "buttons.acceptQuote": "ignored by the kit" } });
    const first = await changedWords("de-DE", { side: "staff", fetchImpl });
    const again = await changedWords("de-DE", { side: "staff", fetchImpl });
    expect(again).toBe(first);
    expect(first.screens).toEqual({ "cw.day.title": "Heute bei mir" });
    expect(asked.sort()).toEqual(["/apps/crm/staff/_words/legal/de-DE.json?v=4", "/apps/crm/staff/_words/shared/de-DE.json?v=4", "/apps/crm/staff/_words/staff/de-DE.json?v=4"]);
  });
});

describe("a word", () => {
  it("is the changed word, else the shipped one, else English, and never the key", () => {
    expect(lookUp("cw.day.title", "de-DE", { "cw.day.title": "Heute bei mir" })).toEqual({ raw: "Heute bei mir", tag: "de-DE" });
    expect(lookUp("cw.day.title", "de-DE", {})).toEqual({ raw: "Mein Tag", tag: "de-DE" });
    expect(lookUp("cw.day.title", "sw-KE", {})).toEqual({ raw: "My day", tag: "en-US" });
    expect(lookUp("cw.day.title", "sw-KE", { "cw.day.title": "Siku yangu" })).toEqual({ raw: "Siku yangu", tag: "sw-KE" });
    expect(lookUp("no.such.key", "de-DE", {})).toBeNull();
    expect(createT("de-DE")("no.such.key" as never)).toBe("");
    // A key built from data falls back to the seed's own English, never to itself.
    expect(tOr("data.company.nobody", "Nobody Ltd")).toBe("Nobody Ltd");
  });

  it("that is locked keeps the shipped words in the app's languages, and takes what was written in an added one", () => {
    expect(lookUp("text.box", "de-DE", { "text.box": "Simsen Sie mir" })).toEqual({ raw: "Schreiben Sie mir per SMS zu meiner Anfrage", tag: "de-DE" });
    expect(lookUp("text.box", "en-US", { "text.box": "Text me" })?.raw).toBe("Text me about my enquiry");
    expect(lookUp("text.box", "sw-KE", { "text.box": "Nitumie ujumbe kuhusu ombi langu" })).toEqual({ raw: "Nitumie ujumbe kuhusu ombi langu", tag: "sw-KE" });
  });

  it("takes the plural forms of the language it is written in, for any tag", () => {
    expect(pluralOrder("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pluralOrder("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pluralOrder("sw-KE")).toEqual(["one", "other"]);
    expect(pluralOrder("not a tag")).toEqual(["other"]);
    expect(pluralForm("{count} siku|{count} siku", 1, "sw-KE")).toBe("{count} siku");
    expect(pluralForm("{n} den|{n} dny|{n} dne|{n} dní", 1.5, "cs-CZ")).toBe("{n} dne");
    // A Swahili page reading a word nobody wrote takes English's forms.
    expect(createT("sw-KE")("room.fact.sitting.days", undefined, 3)).toBe("3 days in stage");
    expect(createT("fr-FR")("room.fact.sitting.days", undefined, 1e6)).toBe(createT("fr-FR")("room.fact.sitting.days", undefined, 2).replace("2", "1000000"));
  });
});

describe("the legal lines", () => {
  it("stay the kit's own in its languages, and in an added language read the written words over English", () => {
    expect(acceptWords("de-DE", { "buttons.acceptQuote": "Annehmen" })).toBe(BUTTON_WORDS["de-DE"].acceptQuote);
    expect(acceptWords("sw-KE")).toBe(BUTTON_WORDS["en-US"].acceptQuote);
    expect(acceptWords("sw-KE", { "buttons.acceptQuote": "Kubali na ulipe" })).toBe("Kubali na ulipe");
    expect(kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", "sw-KE", { "withdrawalButtons.start": "Ghairi mkataba" })).toEqual({ start: "Ghairi mkataba", confirm: "Confirm the cancellation" });
  });
});

describe("the page", () => {
  it("opens in a language the server added, its changed words over English, and the legal kit's written words", async () => {
    const { fetchImpl } = server({ "shared/sw-KE": {}, "customer/sw-KE": { "customer.brand": "Bei yako" }, "legal/sw-KE": { "buttons.acceptQuote": "Kubali na ulipe" } });
    vi.stubGlobal("fetch", fetchImpl);
    setServedWords({ translations: { v: 1, base: "/_words/" }, languages: [ENGLISH, SWAHILI] }, "customer");
    await changedWords("sw-KE");
    let seen: ReturnType<typeof useI18n> | null = null;
    function Probe() {
      seen = useI18n();
      return <p>{seen.t("customer.brand")}</p>;
    }
    const html = renderToString(
      <I18nProvider person="sw_KE">
        <Probe />
      </I18nProvider>,
    );
    expect(html).toBe("<p>Bei yako</p>");
    const page = seen as unknown as ReturnType<typeof useI18n>;
    expect(page.locale).toBe("sw-KE");
    expect(page.dir).toBe("ltr");
    expect(acceptWords(page.locale, page.legal)).toBe("Kubali na ulipe");
    // A word nobody wrote in Swahili is the English, never its key.
    expect(page.t("customer.quotation")).toBe(MESSAGES["en-US"]["customer.quotation"]);
  });
});

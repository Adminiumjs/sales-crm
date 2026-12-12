/**
 * A tiny, dependency-free i18n runtime for this example app.
 *
 * Deliberately not i18next: the app ships as a self-contained demo people
 * clone and read, so a small context beats a 40 KB dependency. It covers
 * exactly what the app needs — message lookup with `{placeholder}`
 * substitution, a persisted locale, `lang`/`dir` stamping on <html>, and
 * memoized `Intl` formatters for money, numbers and dates.
 *
 * Where a word comes from, first to last:
 *   1. the words people changed in Adminium for this language (`served.ts`,
 *      from Adminium 0.3.99), this side's parts only;
 *   2. the words this app ships in that language (`translations/`);
 *   3. English. A language the server added and nobody wrote a word of reads
 *      English throughout; a key is never shown.
 *
 * Plurals: `t()` takes an optional `count`, and a message may carry
 * `|`-separated variants selected through `Intl.PluralRules`, e.g.
 *   "{count} deal|{count} deals"                                   (en: one|other)
 *   "{count} obchod|{count} obchody|{count} obchodu|{count} obchodů" (cs: one|few|many|other)
 * One form per plural category of the word's language, in CLDR's order (zero,
 * one, two, few, many, other), the categories being the ones `Intl` names for
 * that language — so any language the server offers writes its own forms, and a
 * word read in English takes English's.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_LOCALE,
  asTag,
  dirFor,
  isLocaleTag,
  isShippedTag,
  resolveLocale,
  type LocaleTag,
} from "./locales.ts";
import { LOCKED, MESSAGES, type Bundle, type MessageKey } from "./messages/index.ts";
import { changedNow, changedWords, NO_CHANGES, type ChangedWords } from "./served.ts";
import { mountKey } from "../lib/mountKey.ts";

/** This install's own language key: two installs on one host never share what their readers chose (`lib/mountKey.ts`). */
const STORAGE_KEY = mountKey("sales-crm-locale");

/** CLDR's plural categories, in the order translators write `|` variants. */
const CLDR_ORDER: readonly Intl.LDMLPluralRule[] = ["zero", "one", "two", "few", "many", "other"];

/** A language's plural categories in CLDR's order, as `Intl` names them; `other` alone for a tag it cannot read. */
export function pluralOrder(tag: string): Intl.LDMLPluralRule[] {
  try {
    const categories = new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
    return CLDR_ORDER.filter((category) => categories.includes(category));
  } catch {
    return ["other"];
  }
}

/** The form of a `|` word for `count`, in the language the word is written in. */
export function pluralForm(raw: string, count: number, tag: string): string {
  const variants = raw.split("|");
  let category: Intl.LDMLPluralRule = "other";
  try {
    category = new Intl.PluralRules(tag).select(count);
  } catch {
    // A tag Intl cannot read has one form.
  }
  const idx = pluralOrder(tag).indexOf(category);
  return variants[idx === -1 ? variants.length - 1 : Math.min(idx, variants.length - 1)]!;
}

/**
 * A word in one language: the changed word, the shipped one, else English, and the language it is written in (its
 * plural forms are that language's). A locked key takes no change in a language the app ships: the words a customer
 * says yes to texts by are the words shipped.
 */
export function lookUp(
  key: string,
  tag: LocaleTag,
  changed: Readonly<Record<string, string>>,
  messages: Bundle = MESSAGES,
): { raw: string; tag: LocaleTag } | null {
  const edited = isShippedTag(tag) && LOCKED.has(key) ? undefined : changed[key];
  if (edited !== undefined && edited !== "") return { raw: edited, tag };
  const own = isShippedTag(tag) ? messages[tag][key] : undefined;
  if (own !== undefined && own !== "") return { raw: own, tag };
  const english = messages[DEFAULT_LOCALE][key];
  return english === undefined ? null : { raw: english, tag: DEFAULT_LOCALE };
}

/**
 * The page's `t` for one language: lookup (the changed word, the shipped one, else English), plural choice in the
 * word's own language, placeholders filled. A key that names no word says nothing rather than show itself.
 */
export function createT(locale: LocaleTag, messages: Bundle = MESSAGES, changed: Readonly<Record<string, string>> = {}): TFunction {
  return (key, params, count) => {
    const found = lookUp(key, locale, changed, messages);
    let raw = found?.raw ?? "";

    if (count !== undefined && found !== null && raw.includes("|")) raw = pluralForm(raw, count, found.tag);

    const all = count === undefined ? params : { count, ...params };
    if (!all) return raw;
    return raw.replace(/\{(\w+)\}/g, (m: string, name: string) =>
      name in all ? String(all[name as keyof typeof all]) : m,
    );
  };
}

export type TFunction = (
  key: MessageKey,
  params?: Record<string, string | number>,
  count?: number,
) => string;

interface I18nValue {
  locale: LocaleTag;
  dir: "ltr" | "rtl";
  setLocale: (t: LocaleTag) => void;
  t: TFunction;
  /**
   * The legal kit's words written in Adminium for this language (by the kit's ids), for `kitSetIn`: empty in the
   * kit's own languages, where its words are locked, and wherever nobody wrote any.
   */
  legal: Readonly<Record<string, string>>;
  /** Currency is a property of the money, not of the reader's language. */
  money: (value: number, currency?: string) => string;
  number: (n: number, opts?: Intl.NumberFormatOptions) => string;
  date: (d: Date | number, opts?: Intl.DateTimeFormatOptions) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/** The language the page opens in, when the server names none for the person: the one chosen before, else the browser's best offered match. */
export function initialLocale(): LocaleTag {
  try {
    const stored = asTag(localStorage.getItem(STORAGE_KEY));
    if (isLocaleTag(stored)) return stored;
  } catch {
    // Private mode / storage disabled — fall through to the browser's list.
  }
  return resolveLocale(navigator.languages ?? [navigator.language]);
}

/** The language a person's own setting names, when the page offers it (written as `de-DE` whatever the spelling); else the page's own pick. */
export function openingLocale(person?: string | null): LocaleTag {
  const named = asTag(person);
  return isLocaleTag(named) ? named : initialLocale();
}

/** Reads the changed words of the language the page opens in, so the first frame already shows them. Never throws. */
export async function preloadChangedWords(person?: string | null): Promise<void> {
  await changedWords(openingLocale(person));
}

/**
 * `person` is the language the signed-in person chose in Adminium, when the
 * server says it: their own setting wins over what this browser remembers and
 * over the browser's own list, so the app speaks as the rest of Adminium does
 * to them, on any device. A language the server added counts once the server
 * offers it.
 */
export function I18nProvider({ children, person }: { children: ReactNode; person?: string | null }) {
  const [locale, setLocaleState] = useState<LocaleTag>(() => openingLocale(person));
  const dir = dirFor(locale);
  // The changed words, kept with the language they are for: a switch never shows another language's.
  const [changed, setChanged] = useState<{ tag: LocaleTag; words: ChangedWords }>(() => ({ tag: locale, words: changedNow(locale) ?? NO_CHANGES }));

  useEffect(() => {
    let live = true;
    void changedWords(locale).then((words) => {
      if (live) setChanged((was) => (was.tag === locale && was.words === words ? was : { tag: locale, words }));
    });
    return () => {
      live = false;
    };
  }, [locale]);

  // Stamp <html> so CSS logical properties resolve and screen readers announce
  // the right language. This is the single switch that turns RTL on.
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute("lang", locale);
    el.setAttribute("dir", dir);
  }, [locale, dir]);

  const setLocale = useCallback((next: LocaleTag) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not being able to remember the choice is not a reason to refuse it.
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const words = changed.tag === locale ? changed.words : NO_CHANGES;
    const nf = new Intl.NumberFormat(locale);
    const t = createT(locale, MESSAGES, words.screens);

    return {
      locale,
      dir,
      setLocale,
      t,
      legal: words.legal,
      money: (v, currency = "USD") =>
        new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          maximumFractionDigits: 0,
        }).format(v),
      number: (n, opts) =>
        opts ? new Intl.NumberFormat(locale, opts).format(n) : nf.format(n),
      date: (d, opts) => new Intl.DateTimeFormat(locale, opts).format(d),
    };
  }, [locale, dir, setLocale, changed]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (ctx === null) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/** Shorthand for the common case. */
export function useT(): TFunction {
  return useI18n().t;
}

export { LOCALES, LOCALE_TAGS, DEFAULT_LOCALE, nativeName, offeredTags, type LocaleTag, type ShippedTag } from "./locales.ts";
export type { MessageKey } from "./messages/index.ts";

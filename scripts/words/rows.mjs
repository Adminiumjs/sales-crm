// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `rows`): ROW TUPLES, A KEY AND EVERY LANGUAGE IN ONE ARRAY.
 *
 * An app that writes its screens' words a key at a time, the English and its
 * translations side by side, and turns the rows into one table per language
 * with a function of its own:
 *
 *   export const crew = tables({ "cw.day.title": ["My day", "Mein Tag", "Ma journée", …], … });
 *
 * Which language each place of a row is, is the app's own order (its
 * `ORDER`), and it is not every app's: one writes German second, another
 * Arabic last. So this never assumes one. It imports the module the config
 * names for the order and reads every area through the app's own function, so
 * the places are turned into languages by exactly the code the app's runtime
 * ran. A module that exports the rows themselves (a half that another area
 * spreads in, or an app without the function) is read by that order too.
 *
 * Then it checks the order against the words: a language written in its own
 * script (Arabic, Chinese) must be in that script in nearly every row of an
 * area, so a row read with two places swapped stops the run instead of filing
 * German as Danish. Simplified and Traditional Chinese are told apart by the
 * characters only one of them uses.
 *
 * It returns what `area-modules.mjs` returns, and like it never decides a word:
 * a key two areas give two texts is an error.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ENGLISH } from './folder.mjs';

/** The scripts a language's words are written in, for the check of the order: a row of it shows one of these. */
const SCRIPT = {
  ar: /\p{Script=Arabic}/u,
  zh: /\p{Script=Han}/u,
};

/** Characters only Simplified Chinese writes, and only Traditional (each the other's form of one word). */
const SIMPLIFIED = /[们这个说时间对发经话还会请让为过进动开关门问题机东车书买卖长办应该样网点认识运]/u;
const TRADITIONAL = /[們這個說時間對發經話還會請讓為過進動開關門問題機東車書買賣長辦應該樣網點認識運]/u;

/**
 * How many of an area's rows may miss their language's script before the order is taken to be wrong (a name, a code,
 * "PDF"): a tenth of them, and never fewer than two in a small area.
 */
const OFF_SCRIPT_SHARE = 0.1;
const OFF_SCRIPT_FEW = 2;

/** The app's order of a row's places, from the module the config names, checked to name each language once with English. */
async function orderOf(appDir, { file, name }) {
  const path = join(appDir, file);
  if (!existsSync(path)) throw new Error(`The rows' order is read from ${file}, and there is no such file.`);
  const order = (await import(pathToFileURL(path).href))[name];
  if (!Array.isArray(order) || order.some((tag) => typeof tag !== 'string')) throw new Error(`${file} exports no ${name}, the list of languages a row's places are.`);
  if (new Set(order).size !== order.length) throw new Error(`${file}: ${name} names a language twice.`);
  if (!order.includes(ENGLISH)) throw new Error(`${file}: ${name} has no ${ENGLISH}, the language the words are written in.`);
  return order;
}

const isRow = (value, length) => Array.isArray(value) && value.length === length && value.every((text) => typeof text === 'string');

/** A module's words by language: what the app's function made of its rows, or its rows read in `order`. */
function byLanguage(module, order, label) {
  const tables = Object.entries(module).filter(([, value]) => value !== null && typeof value === 'object' && !Array.isArray(value) && typeof value[ENGLISH] === 'object');
  const rows = Object.entries(module).filter(([, value]) => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0 && Object.values(value).every((row) => isRow(row, order.length)));
  if (tables.length + rows.length !== 1) throw new Error(`${label} exports ${String(tables.length)} tables of words by language and ${String(rows.length)} objects of rows, and this reads exactly one of either.`);
  if (tables.length === 1) {
    const table = tables[0][1];
    const tags = Object.keys(table);
    if (tags.length !== order.length || tags.some((tag) => !order.includes(tag))) throw new Error(`${label}: its tables are in ${tags.join(', ')}, and a row's places are ${order.join(', ')}.`);
    return table;
  }
  const out = Object.fromEntries(order.map((tag) => [tag, {}]));
  for (const [key, row] of Object.entries(rows[0][1])) order.forEach((tag, at) => (out[tag][key] = row[at]));
  return out;
}

/** The rows of one area that miss their language's script, by language, when more than a few do: the order is wrong. */
export function offScript(byTag) {
  const english = byTag[ENGLISH] ?? {};
  const wrong = [];
  for (const [tag, words] of Object.entries(byTag)) {
    const language = tag.split('-')[0];
    const script = SCRIPT[language];
    if (script === undefined) continue;
    const keys = Object.keys(words).filter((key) => /\p{L}{3}/u.test((english[key] ?? '').replace(/\{[^}]*\}/g, '')));
    if (keys.length === 0) continue;
    const off = keys.filter((key) => !script.test(words[key]));
    if (off.length > Math.max(OFF_SCRIPT_FEW, keys.length * OFF_SCRIPT_SHARE)) wrong.push(`${tag}: ${String(off.length)} of ${String(keys.length)} rows are not in its script ("${words[off[0]]}")`);
    if (language === 'zh') {
      const text = keys.map((key) => words[key]).join('');
      const simplified = (text.match(new RegExp(SIMPLIFIED, 'gu')) ?? []).length;
      const traditional = (text.match(new RegExp(TRADITIONAL, 'gu')) ?? []).length;
      const region = tag.split('-')[1];
      if (region === 'CN' && traditional > simplified) wrong.push(`${tag}: its rows read as Traditional Chinese`);
      if ((region === 'TW' || region === 'HK') && simplified > traditional) wrong.push(`${tag}: its rows read as Simplified Chinese`);
    }
  }
  return wrong;
}

/**
 * The words of the row modules, as `{ tag: { key: text } }` in the English's
 * order, and each key's area. `areas` is the registry's order of the module
 * file names; `order` is `{ file, name }`, the module and export holding the
 * app's order of a row's places. Null when the folder is gone (the words are
 * in `translations/` already).
 */
export async function read(appDir, { dir, areas, order: orderFrom }) {
  const root = join(appDir, dir);
  if (!existsSync(root)) return null;
  const order = await orderOf(appDir, orderFrom);
  const words = {};
  const areaOf = {};
  for (const area of areas) {
    const file = join(root, `${area}.ts`);
    const label = `${dir}/${area}.ts`;
    if (!existsSync(file)) throw new Error(`${label} is in the list of row areas, and there is no such file.`);
    const byTag = byLanguage(await import(pathToFileURL(file).href), order, label);
    const wrong = offScript(byTag);
    if (wrong.length > 0) throw new Error(`${label} does not read in the order ${order.join(', ')}:\n  ${wrong.join('\n  ')}`);
    for (const tag of order) {
      for (const [key, text] of Object.entries(byTag[tag])) {
        if (typeof text !== 'string') throw new Error(`${label}: "${key}" is not a string in ${tag}.`);
        if (tag === ENGLISH && key in areaOf && words[ENGLISH][key] !== text) throw new Error(`${label}: "${key}" is "${words[ENGLISH][key]}" in ${areaOf[key]}, and "${text}" here.`);
        if (tag !== ENGLISH) {
          const held = words[tag]?.[key];
          if (held !== undefined && held !== text) throw new Error(`${label}: "${key}" (${tag}) is "${held}" already, and "${text}" here.`);
        }
        if (tag === ENGLISH) areaOf[key] ??= area;
        (words[tag] ??= {})[key] = text;
      }
    }
  }
  return { words, areaOf };
}

// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `inline`): THE MANIFEST'S LABELS, WRITTEN IN THE MANIFEST.
 *
 * An app whose manifest is a JSON file written by hand gives each label every
 * language where it stands:
 *
 *   "label": { "en-US": "Stage", "de-DE": "Phase", "fr-FR": "Étape", … }
 *
 * The folder's `manifest` part keys a label by its English, one word per
 * language. This reads it from those maps, and writes it back into them: the
 * folder is where a label's translations are written, and the manifest is
 * written from it (`npm run words`, and at build), so the two never drift.
 *
 * One English may need two words where it stands ("Sent" of a quote, "Sent"
 * of a text). Where Adminium reads a label by its place as well as by its
 * English, the folder keys the place's words `English#id` (`Quotes#table:quotes`),
 * so an edit made on a server reaches that place alone. Adminium reads these
 * places so: a nav link (`navLinks[ref=…].label`, `link:`), a nav group
 * (`navGroups[key=…]`, `group:`), a part (`modules[id=…]`, `part:`), a rule's
 * name (`automations[key=…].name`, `rule:`), and a table's plural label, or its
 * label when it has no plural (`table:`). Any other place (a column, a choice,
 * an action, a page's column) is read by its English only: a map's language
 * that differs from the folder's word for its English is the place's own,
 * kept in a small file beside the manifest (the config's `places`):
 *
 *   { "requiredSchema.tables[ref=texts].columns[ref=sent_at].label": { "en-US": "Sent", "de-DE": "Gesendet" } }
 *
 * A place is named by the path to its map, an array's item by its `ref`,
 * `key`, `id` or `name` when that is unique among its siblings, else by its
 * index (`items[#3]`). The place keeps its English beside its words: when the
 * English there changes, the run stops, so a word is never kept for another
 * label.
 *
 * The first run (no folder yet) takes, for each English and language, the
 * word most of its places say (the first one met on a tie) into the folder,
 * and every other place's word under its `English#id`, or into `places`. An
 * entry of `places` at a place Adminium reads by its id moves to its
 * `English#id`; an `English#id` whose place is gone, or says another English,
 * stops the run. After that the folder and
 * `places` are the source, and the manifest's words are what is written from
 * them: a word changed in a map by hand is put back, unless its English is new
 * to the folder (then it is read as the first run reads it).
 *
 * A map whose values are not all strings is not a label (an e-mail's
 * languages). The config's `skip` names places a label must never be read
 * from, by a part of their path (`textConsent`: the words a customer agrees
 * to, which a log keeps as they read them).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ENGLISH, jsonText } from './folder.mjs';

const IDS = ['ref', 'key', 'id', 'name'];

/** How an item of an array is named in a place: by an id unique among its siblings, else by its index. */
function itemName(items, at) {
  const item = items[at];
  if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
    for (const field of IDS) {
      const value = item[field];
      if (typeof value === 'string' && items.filter((other) => other !== null && typeof other === 'object' && other[field] === value).length === 1) return `${field}=${value}`;
    }
  }
  return `#${String(at)}`;
}

const ID = '[A-Za-z0-9][A-Za-z0-9._-]{0,63}';
const SPLIT = new RegExp(`^(.*)#((?:nav|group|link|part|table|rule):${ID})$`);
const PLACES = [
  [new RegExp(`^navLinks\\[ref=(${ID})\\]\\.label$`), 'link'],
  [new RegExp(`^navGroups\\[key=(${ID})\\]\\.label$`), 'group'],
  [new RegExp(`^modules\\[id=(${ID})\\]\\.label$`), 'part'],
  [new RegExp(`^automations\\[key=(${ID})\\]\\.name$`), 'rule'],
  [new RegExp(`^requiredSchema\\.tables\\[ref=(${ID})\\]\\.labelPlural$`), 'table'],
  [new RegExp(`^requiredSchema\\.tables\\[ref=(${ID})\\]\\.label$`), 'table'],
];

/**
 * The id Adminium reads the label at a place by (`table:quotes`), or null for
 * a place it reads by the English alone. A table's label is read by its id
 * only when the table has no plural label: the one reader of a table's id
 * takes the plural first.
 */
export function splitIdOf(place, manifest) {
  for (const [pattern, kind] of PLACES) {
    const found = pattern.exec(place);
    if (found === null) continue;
    if (kind === 'table' && place.endsWith('.label') && manifest.requiredSchema?.tables?.find((table) => table?.ref === found[1])?.labelPlural !== undefined) return null;
    return `${kind}:${found[1]}`;
  }
  return null;
}

/** A folder key's English and place (`Quotes#table:quotes`), or null for a plain English. */
export function splitOf(key) {
  const found = SPLIT.exec(key);
  return found === null ? null : { english: found[1], id: found[2] };
}

const isLabel = (value) => value !== null && typeof value === 'object' && !Array.isArray(value) && typeof value[ENGLISH] === 'string' && Object.values(value).every((text) => typeof text === 'string');

/** Every label map of a manifest, in the order met: `[{ place, map }]` (the map itself, so a writer can change it). */
export function labelsOf(manifest, skip = []) {
  const out = [];
  const walk = (value, place) => {
    if (skip.some((part) => place.split(/[.[\]]/).includes(part))) return;
    if (Array.isArray(value)) {
      value.forEach((item, at) => walk(item, `${place}[${itemName(value, at)}]`));
      return;
    }
    if (value === null || typeof value !== 'object') return;
    if (isLabel(value)) {
      out.push({ place, map: value });
      return;
    }
    for (const [key, inner] of Object.entries(value)) walk(inner, place === '' ? key : `${place}.${key}`);
  };
  walk(manifest, '');
  return out;
}

/** The word most maps of one English say in one language (the first met on a tie). */
function mostSaid(texts) {
  const count = new Map();
  for (const text of texts) count.set(text, (count.get(text) ?? 0) + 1);
  let best;
  for (const [text, n] of count) if (best === undefined || n > count.get(best)) best = text;
  return best;
}

/** The places file, or null when there is none yet. */
function readPlaces(appDir, file) {
  const path = join(appDir, file);
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

/**
 * The `manifest` part as `{ tag: { english: text } }` and the files to write
 * (the manifest with its words from the folder, and `places`), or null when
 * the manifest is not there. `folder` is the folder as read now, or null.
 */
export async function read(appDir, { file, places: placesFile, skip = [] }, folder = null) {
  const path = join(appDir, file);
  if (!existsSync(path)) return null;
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  const labels = labelsOf(manifest, skip);
  const held = folder?.words.manifest ?? null;
  const heldEnglish = held?.[ENGLISH] ?? null;
  const known = readPlaces(appDir, placesFile);

  // Every English and, per language, what its maps say, in the order met.
  const said = new Map();
  for (const { map } of labels) {
    const english = map[ENGLISH];
    if (english.trim() === '') throw new Error(`${file}: a label's English is empty.`);
    const byTag = said.get(english) ?? said.set(english, new Map()).get(english);
    for (const [tag, text] of Object.entries(map)) {
      if (tag === ENGLISH) continue;
      (byTag.get(tag) ?? byTag.set(tag, []).get(tag)).push(text);
    }
  }
  const isNew = (english) => known === null || heldEnglish === null || !(english in heldEnglish);
  const words = { [ENGLISH]: {} };
  for (const [english, byTag] of said) {
    words[ENGLISH][english] = english;
    for (const [tag, texts] of byTag) {
      const kept = isNew(english) ? undefined : held[tag]?.[english];
      (words[tag] ??= {})[english] = kept ?? mostSaid(texts);
    }
  }
  // A language the folder has a word in, for an English no map gives that language: the folder's word stands.
  if (held !== null) {
    for (const [tag, own] of Object.entries(held)) {
      if (tag === ENGLISH) continue;
      for (const [english, text] of Object.entries(own)) if (english in words[ENGLISH] && words[tag]?.[english] === undefined) (words[tag] ??= {})[english] = text;
    }
  }
  // Every language in the English's order.
  const order = Object.keys(words[ENGLISH]);
  for (const tag of Object.keys(words)) if (tag !== ENGLISH) words[tag] = Object.fromEntries(order.filter((english) => english in words[tag]).map((english) => [english, words[tag][english]]));

  // The places Adminium reads by their id, and the words a place there says that its English does not.
  const ids = new Map(labels.map(({ place }) => [place, splitIdOf(place, manifest)]).filter(([, id]) => id !== null));
  const heldSplits = new Map(Object.keys(heldEnglish ?? {}).flatMap((key) => (splitOf(key) === null ? [] : [[key, splitOf(key)]])));
  const splits = new Map();
  for (const { place, map } of labels) {
    const id = ids.get(place);
    if (id === undefined) continue;
    const english = map[ENGLISH];
    const key = `${english}#${id}`;
    let own = null;
    if (!isNew(english) && heldSplits.has(key)) own = Object.fromEntries(Object.entries(held).filter(([tag]) => tag !== ENGLISH && held[tag][key] !== undefined).map(([tag]) => [tag, held[tag][key]]));
    else if (!isNew(english) && known?.[place] !== undefined && known[place][ENGLISH] === english) own = Object.fromEntries(Object.entries(known[place]).filter(([tag]) => tag !== ENGLISH));
    else if (isNew(english)) {
      const differs = Object.entries(map).filter(([tag, text]) => tag !== ENGLISH && text !== words[tag][english]);
      if (differs.length > 0) own = Object.fromEntries(Object.entries(map).filter(([tag]) => tag !== ENGLISH));
    }
    heldSplits.delete(key);
    if (own === null) continue;
    splits.set(key, { english, words: Object.fromEntries(Object.keys(words).filter((tag) => tag !== ENGLISH).map((tag) => [tag, own[tag] ?? words[tag][english]]).filter(([, text]) => text !== undefined)) });
  }
  for (const [key, { english, id }] of heldSplits) {
    const there = labels.find(({ place }) => ids.get(place) === id);
    throw new Error(there === undefined
      ? `translations/manifest: "${key}" is for a label at ${id}, and Adminium reads no label of ${file} by that id any more. Remove it from every language, or key it by where its label moved.`
      : `translations/manifest: "${key}" is for "${english}", and the label at ${id} is "${there.map[ENGLISH]}" now. Write its words again for the new English, or remove them.`);
  }
  // Each English's places right after it, in the order met.
  const plain = Object.keys(words[ENGLISH]);
  const keyed = plain.flatMap((english) => [english, ...[...splits.keys()].filter((key) => splits.get(key).english === english)]);
  for (const [key, split] of splits) {
    words[ENGLISH][key] = split.english;
    for (const [tag, text] of Object.entries(split.words)) words[tag][key] = text;
  }
  for (const tag of Object.keys(words)) words[tag] = Object.fromEntries(keyed.filter((key) => key in words[tag]).map((key) => [key, words[tag][key]]));

  // The places' own words, where Adminium reads by the English alone: the file's, checked, and a place of an English new to the folder that says another word.
  const places = {};
  const at = new Map(labels.map((label) => [label.place, label.map]));
  for (const [place, own] of Object.entries(known ?? {})) {
    const map = at.get(place);
    if (map === undefined) throw new Error(`${placesFile}: there is no label at ${place} in ${file} any more. Remove its entry, or name the place it moved to.`);
    if (own[ENGLISH] !== map[ENGLISH]) throw new Error(`${placesFile}: the label at ${place} is "${map[ENGLISH]}" now, and its own words are for "${String(own[ENGLISH])}". Write them again for the new English, or remove them.`);
    if (!isNew(map[ENGLISH]) && !ids.has(place)) places[place] = own;
  }
  for (const { place, map } of labels) {
    if (!isNew(map[ENGLISH]) || ids.has(place)) continue;
    const own = Object.fromEntries(Object.entries(map).filter(([tag, text]) => tag !== ENGLISH && text !== words[tag][map[ENGLISH]]));
    if (Object.keys(own).length > 0) places[place] = { [ENGLISH]: map[ENGLISH], ...own };
  }
  const sorted = Object.fromEntries(labels.filter(({ place }) => place in places).map(({ place }) => [place, places[place]]));

  return { words, files: { [file]: jsonText(withLabels(manifest, words, sorted, skip)), [placesFile]: jsonText(sorted) } };
}

/**
 * A copy of the manifest with each label's languages written from `words` (the
 * folder's `manifest` part: a place's `English#id`, else its English) and
 * `places` (the places' own words). A language the folder has no word for
 * keeps the map's. Throws on a place whose English is not the map's.
 */
export function withLabels(manifest, words, places = {}, skip = []) {
  const out = structuredClone(manifest);
  const tags = Object.keys(words).filter((tag) => tag !== ENGLISH);
  for (const { place, map } of labelsOf(out, skip)) {
    const english = map[ENGLISH];
    const id = splitIdOf(place, out);
    const split = id === null || words[ENGLISH]?.[`${english}#${id}`] === undefined ? null : `${english}#${id}`;
    const own = places[place];
    if (own !== undefined && own[ENGLISH] !== english) throw new Error(`The label at ${place} is "${english}", and its own words are for "${String(own[ENGLISH])}".`);
    for (const tag of tags) {
      const text = own?.[tag] ?? (split === null ? undefined : words[tag]?.[split]) ?? words[tag]?.[english];
      if (text !== undefined) map[tag] = text;
    }
  }
  return out;
}

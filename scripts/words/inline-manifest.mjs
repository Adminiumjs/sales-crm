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
 * of a text). A map's language that differs from the folder's word for its
 * English is the place's own, kept in a small file beside the manifest (the
 * config's `places`):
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
 * and every other place's word into `places`. After that the folder and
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

  // The places' own words: the file's, checked, and a place of an English new to the folder that says another word.
  const places = {};
  const at = new Map(labels.map((label) => [label.place, label.map]));
  for (const [place, own] of Object.entries(known ?? {})) {
    const map = at.get(place);
    if (map === undefined) throw new Error(`${placesFile}: there is no label at ${place} in ${file} any more. Remove its entry, or name the place it moved to.`);
    if (own[ENGLISH] !== map[ENGLISH]) throw new Error(`${placesFile}: the label at ${place} is "${map[ENGLISH]}" now, and its own words are for "${String(own[ENGLISH])}". Write them again for the new English, or remove them.`);
    if (!isNew(map[ENGLISH])) places[place] = own;
  }
  for (const { place, map } of labels) {
    if (!isNew(map[ENGLISH])) continue;
    const own = Object.fromEntries(Object.entries(map).filter(([tag, text]) => tag !== ENGLISH && text !== words[tag][map[ENGLISH]]));
    if (Object.keys(own).length > 0) places[place] = { [ENGLISH]: map[ENGLISH], ...own };
  }
  const sorted = Object.fromEntries(labels.filter(({ place }) => place in places).map(({ place }) => [place, places[place]]));

  return { words, files: { [file]: jsonText(withLabels(manifest, words, sorted, skip)), [placesFile]: jsonText(sorted) } };
}

/**
 * A copy of the manifest with each label's languages written from `words` (the
 * folder's `manifest` part) and `places` (the places' own words). A language
 * the folder has no word for keeps the map's. Throws on a place whose English
 * is not the map's.
 */
export function withLabels(manifest, words, places = {}, skip = []) {
  const out = structuredClone(manifest);
  const tags = Object.keys(words).filter((tag) => tag !== ENGLISH);
  for (const { place, map } of labelsOf(out, skip)) {
    const english = map[ENGLISH];
    const own = places[place];
    if (own !== undefined && own[ENGLISH] !== english) throw new Error(`The label at ${place} is "${english}", and its own words are for "${String(own[ENGLISH])}".`);
    for (const tag of tags) {
      const text = own?.[tag] ?? words[tag]?.[english];
      if (text !== undefined) map[tag] = text;
    }
  }
  return out;
}

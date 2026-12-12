// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH PART EACH GOES TO.
 *
 * `convert.mjs` reads this. The other scripts here are the same in every app;
 * an app that copies them writes its own of this file.
 */

export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed (`pipe.mjs`).
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /**
   * The screens' words before the folder, in two layouts, each in the registry's order (`messages/index.ts`):
   *
   *   - area modules (`areas`): every language of an area in one object, `{ "en-US": { … }, "de-DE": { … } }`;
   *     `payments.ts` holds two areas, the customer's (`customerpay`) and the quote's (`quotepay`);
   *   - row tuples (`rows`): a key and its eight languages in one array, read in the app's own order of a row's
   *     places (`ORDER` in `table.ts`: English, German, French, Danish, Czech, Simplified and Traditional Chinese,
   *     Arabic). `jobs.ts` puts its two halves (`jobs-office.ts`, `jobs-more.ts`) together.
   */
  screens: [
    {
      layout: 'areas',
      dir: 'src/i18n/strings',
      areas: [
        'base', 'shell', 'today', 'selling', 'quotes', 'deal', 'visits', 'team', 'cover', 'teamwork', 'accounts',
        'territory', 'aftersale', 'customer', { file: 'payments', name: 'customerpay' },
        { file: 'payments', name: 'quotepay' }, 'appsettings',
      ],
    },
    {
      layout: 'rows',
      dir: 'src/i18n/strings',
      order: { file: 'src/i18n/strings/table.ts', name: 'ORDER' },
      areas: [
        'inbox', 'own', 'aftercare', 'finding', 'callnotes', 'supply', 'showroom', 'jobs', 'crew', 'hours', 'fleet',
        'offline', 'vandays', 'removals', 'scorecard', 'dealrules', 'guards', 'signedcopy', 'helping', 'texts',
      ],
    },
  ],

  /**
   * The manifest's labels: written in `whole/manifest.json` itself, every language beside the English (layout
   * `inline`). `whole/` is the app with every stage, and `npm run stage` cuts the released one from it, so the
   * labels are written there and reach `manifest.json` through the stage. A label that needs another word where it
   * stands keeps it in `whole/manifest-places.json`. The words of the enquiry form's texts box are not read: the
   * consent log keeps them with each yes, as the customer read them.
   */
  manifest: { layout: 'inline', file: 'whole/manifest.json', places: 'whole/manifest-places.json', skip: ['textConsent'] },

  /**
   * Which part each area's words go to, instead of by where each key is named (`parts.mjs`). The customer's build
   * carries the base area and its own two (`messages/index.ts` folds the rest out of its bundle), so the parts follow
   * those areas: `base`, which both sides draw, is `shared`; the quote page's words and its payments are `customer`;
   * every other area is the staff side's, `staff`. Once the old modules are gone each key stays in the part the folder
   * has it in.
   */
  areaParts: { areas: { base: 'shared', customer: 'customer', customerpay: 'customer' }, other: 'staff' },

  /** No review ledger: the app kept none before the folder, so there is no `translations/status/` to write. */
  status: undefined,

  /**
   * Keys nobody may change on a server in the languages the app ships: the box a customer says yes to texts by.
   * Whoever works a deal reads them those words and records the yes with them (`TextAnswer.tsx`), and the enquiry
   * form's box says the same words (a test holds the two together), so the words on the page must be the words
   * shipped. A first run writes these into `index.json`; after that the folder's own list stands.
   */
  locked: ['text.box'],

  /** Keys read on signed-out screens, or announced: none named. */
  sensitive: [],
  accessibleNames: [],
};

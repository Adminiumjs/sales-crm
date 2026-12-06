/**
 * The nine roles of `manifest.json`, held to the access matrix.
 *
 * The validator checks that a role is well formed: that a grant names a table
 * the app has, that a limited table says whose its rows are. It does not know
 * who is meant to read what. A sales rep granted every deal validates, and
 * installs. That is checked here.
 *
 * The matrix is written once, as data, at the top: one line per table (or per
 * tables that share a line), one cell per role. Everything below reads it.
 * A change of access is a change of that table first.
 */

import { describe, expect, it } from "vitest";

import manifest from "../../whole/manifest.json";

/* ─────────────────────────────────────────────────────────────────────────── */
/*  THE MATRIX                                                                 */
/* ─────────────────────────────────────────────────────────────────────────── */

/** The role keys, in the order of a matrix line's cells. Each installs as `crm-<key>`. */
const ROLES = ["admin", "sales-manager", "rep", "account-manager", "marketer", "front-desk", "ops-manager", "crew", "read-only"] as const;
type RoleKey = (typeof ROLES)[number];

const NAMES: Record<RoleKey, string> = {
  admin: "CRM admin",
  "sales-manager": "Sales manager",
  rep: "Sales rep",
  "account-manager": "Account manager",
  marketer: "Marketer",
  "front-desk": "Front desk",
  "ops-manager": "Operations manager",
  crew: "Field crew",
  "read-only": "Read-only",
};

/**
 * HOW A CELL READS.
 *
 * Letters are the table rights: R read, C create, U update, D delete,
 * X export (a file out), I import (a file or a pasted list in). `-` is no grant at all.
 *
 * After a colon, the rows every one of the cell's read, update and delete
 * reaches: `own`, `team`, `own+free` and `team+free` (also the rows nobody
 * owns), `won` (every row, only while `state` is `won`). No colon: every row.
 *
 * After a semicolon, one action's own reach, where the actions differ:
 * `r=` read, `u=` update, `d=` delete. `RCUD;r=own+free;u=own;d=own` reads its
 * own rows and the shared ones, and changes only its own.
 *
 * A create is never limited to some rows: a new row is held by the links and
 * the people it names.
 */
/** The four private tables: the manager and the rep of the row, and nobody else. */
const PAIR = ["-", "RCUD:own", "R:own", "-", "-", "-", "-", "-", "-"] as const;
/** Conversations: the four sales roles, each in their own. */
const talk = (cell: string) => [cell, cell, cell, cell, "-", "-", "-", "-", "-"] as const;

//   tables                                      Ad       SM       Rep      AM       Mk   FD   Ops  Cr   RO
const MATRIX: readonly (readonly [readonly string[], ...string[]])[] = [
  // The sales manager keeps the stages and the reasons a deal is lost for; taking one away is the CRM admin's.
  [["stages", "lost_reasons"], "RCUD", "RCU", "R", "R", "-", "-", "-", "-", "R"],
  // The operations manager reads a won deal (five columns: its name, state, close day and how many jobs it has) to make
  // the job of one won before Jobs on site was switched on ("jobs still to make", P15); nothing of an open deal.
  // The account manager reads every won deal, and an open one only while he is listed on it: its quote, its
  // notes and its history, and he comments on it.
  // The CRM admin also brings a list of past deals in: a closed one carries its closed date.
  [["deals"], "RCUDXI", "RCUX:team-owned", "RCU;r=own;u=own-not-helper", "R:won+own", "-", "-", "R:won", "-", "RX"],
  [["deal_stage_changes"], "R", "R:deal", "R:own", "R:own", "-", "-", "-", "-", "R"],
  [["deal_amount_changes"], "R", "R:deal", "R:own", "R:own", "-", "-", "-", "-", "R"],
  // Everybody on a deal reads its notes and comments; a note or a comment is reworded by whoever wrote it, of the deals they
  // are on (a manager no longer rewords her rep's). The manager and the CRM admin reword none: they change no
  // call note, and of a comment only `settled_at` (the manager her team's threads, the CRM admin any).
  [["activities"], "RCD", "RC:deal", "RCU:own;u=own-written-not-helper", "R:own", "-", "-", "-", "-", "R"],
  [["comments"], "RCUD", "RCU:deal", "RCU:own;u=own-written", "RCU:own;u=own-written", "-", "-", "-", "-", "R"],
  [["follow_ups"], "RCUD", "RCU:deal+free-standing", "RCUD;r=own-owned;u=own-owned-not-helper;d=own-owned-not-helper", "RCU;r=own-owned;u=own-owned-not-helper", "-", "-", "-", "-", "R"],
  [["quotes"], "RCUDX", "RCU:deal", "RCU;r=own;u=own-not-helper", "R:own", "-", "-", "-", "-", "RX"],
  // A line of a draft is taken out by whoever works the quote; once the quote is sent the server keeps every line.
  [["quote_lines"], "RCUDX", "RCUD:deal-quote", "RCUD;r=own;u=own-not-helper;d=own-not-helper", "R:own", "-", "-", "-", "-", "RX"],
  // A quote's payments are written by Adminium alone, when money arrives or is given back: read wherever the quote is.
  [["quote_payments"], "R", "R:deal-pay", "R:own", "R:own", "-", "-", "-", "-", "R"],
  // A customer's "Cancel a contract" (plan 84): the CRM admin and the sales manager find its quote and tick it checked.
  // Nobody types one in: it comes through the public door alone, and nobody takes one away.
  [["withdrawals"], "RU", "RU", "-", "-", "-", "-", "-", "-", "-"],
  // The price list: a rep reads what a thing costs at list and writes none of it.
  [["price_list"], "RCUD", "RCU", "R", "-", "-", "-", "-", "-", "R"],
  // Private: each person's own, and nobody else's, the install's owner included. A view nobody owns is nobody's.
  [["saved_views", "saved_searches"], "RCUD:own", "RCUD:own", "RCUD:own", "RCUD:own", "-", "-", "-", "-", "R:own"],
  [["nudge_snoozes"], "RCD:own", "RCD:own", "RCD:own", "-", "-", "-", "-", "-", "-"],
  // Who is on a deal is read by whoever is on it, and written by its owner (or who leads her): `owner's` below.
  [["deal_members"], "RCUD", "RCUD;r=deal;u=team-owner's;d=team-owner's", "RCUD;r=own;u=own-owner's;d=own-owner's", "R:own", "-", "-", "-", "-", "R"],
  // The marketer counts a company's open deals from the mark, and reads nothing else of a deal.
  [["deal_marks"], "R", "R", "R", "R", "R", "-", "-", "-", "R"],
  // A visit is read by whoever reaches its deal; it is moved and cancelled by the rep it names (a manager, those of her people).
  [["site_visits"], "RCUD", "RCUD;r=deal;u=team-named;d=team-named", "RCUD;r=own;u=own-named-not-helper;d=own-named-not-helper", "-", "-", "-", "-", "-", "R"],
  // A rep takes an agreed point back; nobody but the CRM admin removes a visit's write-up (a helper could remove the owner's).
  [["visit_notes"], "RCUD", "RCU:deal-visit", "RCU;r=own;u=own-not-helper", "-", "-", "-", "-", "-", "R"],
  [["visit_agreed"], "RCUD", "RCU:deal-visit", "RCUD;r=own;u=own-not-helper;d=own-not-helper", "-", "-", "-", "-", "-", "R"],
  // Everybody reads every company. A rep (and the account manager) changes one she is the account owner of, has an open
  // deal at, or that nobody owns; the manager her team's and nobody's; the CRM admin any.
  [["companies"], "RCUDXI", "RCUXI;u=team+free", "RCUI;u=own+free", "RCU;u=own+free", "R", "R", "-", "-", "RX"],
  [["contacts"], "RCUDXI", "RCUXI", "RCUI", "RCU", "R", "RC", "-", "-", "RX"],
  // The sales manager changes and removes the territories her team owns, and the ones nobody does.
  [["territories", "territory_places"], "RCUD", "RCUD;u=team+free;d=team+free", "R", "R", "R", "-", "-", "-", "R"],
  // A rep reads what came after a sale and writes none of it: no screen of hers does, and a thank-you mails a contact (the review).
  [["renewals", "referrals"], "RCUD", "R", "R", "RCUD", "-", "-", "-", "-", "R"],
  [["reps"], "RCUD", "RU;u=own", "RU;u=own", "RU;u=own", "-", "-", "-", "-", "R"],
  [["targets"], "RCUD", "RCU;r=team;u=team-not-own", "R:own", "-", "-", "-", "-", "-", "R"],
  [["one_to_ones", "one_to_one_sessions", "coaching_plans", "coaching_areas"], ...PAIR],
  // A step is also the rep's and the manager's of the coaching area it hangs on, and the manager's of its one-to-one;
  // each changes only the ones she owns or set.
  [["actions"], "R:own", "RCUD;r=own+reps-meeting;u=own-or-set;d=own-or-set", "RCU;r=own;u=own-or-set", "-", "-", "-", "-", "-", "-"],
  [["meetings"], "RCUD", "RCUD", "R", "-", "-", "-", "-", "-", "R"],
  // A meeting's decisions are changed by who runs the meeting, whom the server stamps on it.
  [["meeting_decisions"], "RCUD", "RCUD;u=runs;d=runs", "R", "-", "-", "-", "-", "-", "R"],
  // An agenda item is its speaker's: the manager changes her team's, and the ones that name nobody.
  [["meeting_slots"], "RCUD", "RCUD;u=team+free;d=team+free", "R", "-", "-", "-", "-", "-", "R"],
  [["threads"], ...talk("RC:own")],
  // Who is in a conversation is read by its members and the CRM admin; each moves only her own mark.
  [["thread_members"], "RCU;u=own-self", ...talk("RCU;r=own;u=own-self").slice(1)],
  // A message is removed by its author, and by the CRM admin in a conversation she is in.
  [["messages"], "RCU:own", ...talk("RCU;r=own;u=own-written").slice(1)],
  // A starter is her manager's; a step its owner's and its starter's manager's: a rep ticks her own.
  [["starters"], "RCUD", "RCUD;u=team-not-starter;d=team", "R", "-", "-", "-", "-", "-", "R"],
  [["starter_steps"], "RCUD", "RCUD;u=team+free;d=team+free", "RU;u=own", "-", "-", "-", "-", "-", "R"],
  // NARROWER THAN "EVERY COVER": a sales manager does not hold every cover. A cover opens
  // its rep's deals to whoever it names, so a manager who could write one for any rep could read any
  // team's deals by covering for them. They read every cover, and write one for the people they lead.
  // A manager changes or removes a cover only of somebody she leads who is the one AWAY: leading whoever covers is not enough (the review, 2026-10-14).
  [["covers"], "RCUD", "RCUD;u=team-away;d=team-away", "R", "R", "-", "-", "-", "-", "R"],
  [["cover_notes"], "RCUD", "RCUD:deal", "RCU;r=own;u=own-not-helper", "-", "-", "-", "-", "-", "R"],
  [["enquiries"], "RCUDI", "RCU:team+free", "RCU:own+free", "-", "RCI", "RCU:own+free", "-", "-", "R"],
  [["shows"], "RCUD", "R", "R", "-", "RCUD", "R", "-", "-", "R"],
  [["showroom_spaces", "samples", "display_pieces"], "RCUD", "R", "R", "-", "-", "RCUD", "-", "-", "R"],
  [["showroom_bookings", "sample_loans", "sample_chases"], "RCUD", "R", "RCU", "-", "-", "RCUD", "-", "-", "R"],
  // A job is made by the rule when its deal is won, and by the operations manager for a deal won before the part was on:
  // she names a won deal, the only kind she reads.
  [["jobs"], "RCUD", "R:deal", "R:own", "R", "-", "-", "RCU", "-", "R"],
  [["crews", "crew_members", "crew_days"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "R", "R"],
  [["job_visits"], "RCUD", "R:deal-job", "R:own", "R", "-", "-", "RCUD", "RU:own", "R"],
  // A sign-off is never changed or removed once made, by anybody: a correction is a new row that names the one it corrects.
  [["sign_offs"], "RC", "R:deal-job", "R:own", "R", "-", "-", "RC", "RC:own", "R"],
  // A sign-off refused on arrival: written by the crew's phone alone, for its own crew's visit, and read as far
  // as each reads sign-offs. Nobody changes or removes one.
  // The CRM admin removes one, so the snag it names can go.
  [["refused_sign_offs"], "RD", "R:deal-job", "R:own", "R", "-", "-", "R", "RC:own", "R"],
  [["snags"], "RCUD", "R:deal-job", "R:own", "R", "-", "-", "RCUD", "RCU:own", "R"],
  [["delivery_notes", "delivery_note_lines"], "RCUD", "-", "-", "R", "-", "-", "RCUD", "RCU:own", "R"],
  [["waste_removals"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "-", "R"],
  // A visit that left a crew's today or tomorrow is the rules' to write; the crew it left reads its own.
  [["left_visits"], "RD", "-", "-", "-", "-", "-", "R", "R:own", "R"],
  [["feedback"], "RCUD", "R:deal-job", "R:own", "RCUD", "-", "-", "R", "-", "R"],
  [["complaints"], "RCUD", "R:team", "RU:own", "RCUD", "-", "-", "R", "-", "R"],
  [["warranty_claims"], "RCUD", "R:deal-job", "R:own", "RCUD", "-", "-", "RCU", "-", "R"],
  // …and for the same reason she changes and removes a deal's stock need, and a rep (who reads the deal) makes it.
  // The crew reads the needs of its own visits, what to load: a need names the visit its stock goes on.
  [["deal_stock_needs"], "RCUD", "R:deal", "RCU;r=own;u=own-not-helper", "-", "-", "-", "RUD", "R:own", "R"],
  // A crew member is given his crew's vehicle: he reads that one, and its faults, and makes a check, a fault and a
  // fill only for it (a link to a vehicle out of his reach is refused as one that is not there).
  [["vehicles"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "R:own", "R"],
  [["vehicle_faults"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "RC:own", "R"],
  // A crew's vehicle for a day: the office puts it on; the crew reads its own days.
  [["van_days"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "R:own", "R"],
  [["vehicle_checks", "fuel_fills"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "RC:own", "R"],
  // The sign-off and the send-back are the sheet's: a line has no state, so the manager (and the CRM admin, P25) reads the lines.
  [["time_sheets"], "RU", "-", "-", "-", "-", "-", "RU", "RCU:own", "R"],
  [["time_sheet_lines"], "R", "-", "-", "-", "-", "-", "R", "RCU:own", "R"],
  [["certificates"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "R:own", "R"],
  [["subcontractors", "insurance_incidents"], "RCUD", "-", "-", "-", "-", "-", "RCUD", "-", "R"],
  [["outbox"], "R", "-", "-", "-", "-", "-", "-", "-", "-"],
  [["settings"], "RU", "RU", "R", "R", "R", "R", "R", "R", "R"],
];

/** The four tables read by the two people of a row, on the screen, and by nothing else. */
const PRIVATE = ["one_to_ones", "one_to_one_sessions", "coaching_plans", "coaching_areas"] as const;
/** Private too: what a person saves for herself. */
const SAVED_TABLES: readonly string[] = ["saved_views", "saved_searches"];
/** The only roles that hold anything on them. */
const PRIVATE_ROLES: readonly RoleKey[] = ["sales-manager", "rep"];

/** The only roles that take a file out of a table. */
const EXPORTERS: readonly RoleKey[] = ["admin", "sales-manager", "read-only"];

/** Who reads a table's personal columns in clear; everybody else reads them empty. */
const PERSONAL: Record<string, readonly RoleKey[]> = {
  // The marketer reads a contact's address: she sends the campaigns, and a list she cannot read is a list she cannot check.
  contacts: ["admin", "sales-manager", "rep", "account-manager", "marketer", "front-desk"],
  enquiries: ["admin", "sales-manager", "rep", "marketer", "front-desk"],
  // The address and the name a quote was sent to are copied from its contact: as personal there as on the contact.
  // Read-only and the account manager see them masked.
  quotes: ["admin", "sales-manager", "rep"],
  // Who signed a job off, or would not: the crew types the name and reads it back on its phone, the office reads it on the
  // job. A rep, her manager, the account manager and Read-only read it masked.
  sign_offs: ["admin", "ops-manager", "crew"],
  refused_sign_offs: ["admin", "ops-manager", "crew"],
  // A showroom visitor's name, before they are a contact: the front desk books them in, the rep meets them.
  showroom_bookings: ["admin", "rep", "front-desk"],
  // Whom a customer introduced us to, before they are a company here: the account manager thanks for it.
  referrals: ["admin", "account-manager"],
  // A crew member's phone: the operations manager rings her crews, the CRM admin sets them up.
  crew_members: ["admin", "ops-manager"],
  // A job's street and the site's phone, and the copies of them on its visits: the office books the day and rings the site,
  // and the crew goes there (its day sheet, P22). Read-only, a rep and her manager read them masked.
  jobs: ["admin", "ops-manager"],
  job_visits: ["admin", "ops-manager", "crew"],
  // A subcontractor's address: the office asks him for his certificate there (P25, e-mail 11). Read-only sees it masked.
  subcontractors: ["admin", "ops-manager"],
  // Who cancelled a contract, and the address the receipt goes to: the two who check a cancellation against its quote.
  withdrawals: ["admin", "sales-manager"],
};

/** The settings the sales manager may change: the Selling keys. */
const SELLING_KEYS = ["approval_threshold_pct", "quote_valid_days", "quote_warn_days", "sitting_warm_days", "sitting_stale_days", "nudge_quiet_days", "nudge_stuck_days", "nudge_soon_days", "pay_ask", "pay_deposit_pct"];

/** Each button that hands a row to a colleague, and the roles that press it. */
const HAND_OVERS: Record<string, readonly RoleKey[]> = {
  // A deal is handed over by its owner, their manager or the CRM admin: the three roles that change a deal.
  "deals.hand-over": ["admin", "sales-manager", "rep"],
  "enquiries.pass": ["admin", "sales-manager", "rep", "front-desk"],
};

/** The nine parts, each a heading of the menu, and the last heading for the app's own two tables. */
const PARTS: readonly (readonly [string, readonly string[]])[] = [
  ["selling", ["stages", "deals", "deal_stage_changes", "follow_ups", "activities", "lost_reasons", "quotes", "quote_lines", "quote_payments", "comments", "saved_views", "saved_searches", "nudge_snoozes", "deal_members", "deal_marks", "site_visits", "visit_notes", "visit_agreed", "price_list", "deal_amount_changes", "withdrawals"]],
  ["accounts", ["companies", "contacts", "territories", "territory_places", "renewals", "referrals"]],
  ["team", ["reps", "targets", "one_to_ones", "one_to_one_sessions", "coaching_plans", "coaching_areas", "actions", "meetings", "meeting_slots", "meeting_decisions", "threads", "thread_members", "messages", "starters", "starter_steps", "covers", "cover_notes"]],
  ["inbox", ["enquiries", "shows"]],
  ["showroom", ["showroom_spaces", "showroom_bookings", "samples", "sample_loans", "sample_chases", "display_pieces"]],
  ["jobs", ["jobs", "crews", "crew_members", "crew_days", "job_visits", "left_visits", "sign_offs", "refused_sign_offs", "snags", "delivery_notes", "delivery_note_lines", "waste_removals"]],
  ["aftercare", ["feedback", "complaints", "warranty_claims"]],
  ["supply", ["deal_stock_needs"]],
  ["fleet", ["vehicles", "van_days", "vehicle_checks", "vehicle_faults", "fuel_fills", "time_sheets", "time_sheet_lines", "certificates", "subcontractors", "insurance_incidents"]],
  ["setup", ["outbox", "settings"]],
];

const LOCALES = ["en-US", "de-DE", "fr-FR", "cs-CZ", "da-DK", "zh-CN", "zh-TW", "ar-EG"] as const;

/** The records pages not named crm-<table>. */
const PAGES_NAMED_APART: Record<string, string> = {
  // The legal kit's table keeps the law's word; the page is named for what the customer did (Cancel a contract).
  withdrawals: "crm-cancellations",
};

/* ─────────────────────────────────────────────────────────────────────────── */
/*  READING THE MATRIX AND THE MANIFEST                                        */
/* ─────────────────────────────────────────────────────────────────────────── */

type Action = "read" | "create" | "update" | "delete" | "export" | "import";
type RowAction = "read" | "update" | "delete";
interface Reach {
  reach: "own" | "team" | "all";
  unowned?: true;
  while?: { column: string; in: (string | number)[] };
  by?: string;
  via?: string;
  notBy?: string;
  notThrough?: string;
}
type Rows = Partial<Record<RowAction, Reach>>;
interface Cell {
  actions: Action[];
  rows: Rows;
}

const LETTERS: Record<string, Action> = { R: "read", C: "create", U: "update", D: "delete", X: "export", I: "import" };
const REACHES: Record<string, Reach> = {
  own: { reach: "own" },
  team: { reach: "team" },
  "own+free": { reach: "own", unowned: true },
  "team+free": { reach: "team", unowned: true },
  won: { reach: "all", while: { column: "state", in: ["won"] } },
  // Several reaches, any one enough: every won deal, and the deals the reader is on.
  "won+own": [{ reach: "all", while: { column: "state", in: ["won"] } }, { reach: "own" }] as unknown as Reach,
  // Of the rows they reach, only the ones the row's own author column names them in.
  "own-written": { reach: "own", by: "author_id" },
  "team-written": { reach: "team", by: "author_id" },
  // Of the people on the deals they reach, only those of a deal that names them as its owner.
  "own-owner's": { reach: "own", by: "deal_owner_id" },
  "team-owner's": { reach: "team", by: "deal_owner_id" },
  // Of the visits they reach, only the ones that name them as the rep who goes.
  "own-named": { reach: "own", by: "rep_id" },
  "team-named": { reach: "team", by: "rep_id" },
  "team-away": { reach: "team", by: "owner_id" },
  // Of the people of the conversations they are in, only their own row.
  "own-self": { reach: "own", by: "user_id" },
  // Of the actions they reach, only the ones they own or set (a rep reads every step of her plan).
  "own-or-set": [{ reach: "own", by: "owner_id" }, { reach: "own", by: "set_by_id" }] as unknown as Reach,
  // Her own, and the meeting actions her reps set; never another manager's one-to-one or coaching.
  "own+reps-meeting": [{ reach: "own" }, { reach: "team", by: "set_by_id", while: { column: "source", in: ["meeting"] } }] as unknown as Reach,
  // A deal is the sales manager's only when somebody she leads OWNS it (never through a helper or a cover)…
  "team-owned": { reach: "team", by: "owner_id" },
  // …and a row of a deal is judged by that deal's owner, also where the row names a helper.
  deal: { reach: "team", via: "deal_id", by: "owner_id" },
  // Two links down, by the parent's copy of the deal's owner: a quote's lines, a visit's notes, a job's rows.
  "deal-quote": { reach: "team", via: "document_id", by: "deal_owner_id" },
  "deal-pay": { reach: "team", via: "quote_id", by: "deal_owner_id" },
  "deal-visit": { reach: "team", via: "visit_id", by: "deal_owner_id" },
  "deal-job": { reach: "team", via: "job_id", by: "deal_owner_id" },
  // A follow-up on a deal by its deal's owner; one on no deal (a job's call) by its own owner.
  "deal+free-standing": [{ reach: "team", via: "deal_id", by: "owner_id" }, { reach: "team", by: "owner_id", while: { column: "on_deal", in: [0] } }] as unknown as Reach,
  // A follow-up is its owner's, whatever deal it is on.
  "own-owned": { reach: "own", by: "owner_id" },
  // Never the row that names the manager herself (her own target, her own first-year target).
  "team-not-own": { reach: "team", notBy: "rep_id" },
  "team-not-starter": { reach: "team", notBy: "user_id" },
  // Only the decisions of a meeting the person runs.
  runs: { reach: "own", via: "meeting_id", by: "run_by_id" },
  // Ruling 1d: a helper listed on a deal ("Also on this deal") reads it and comments; she changes nothing of it. The
  // change leaves the listing out (`notThrough`, Adminium 0.3.36); the owner's way, a cover's and a row's own column count.
  "own-not-helper": { reach: "own", notThrough: "deal_members" },
  "own-written-not-helper": { reach: "own", by: "author_id", notThrough: "deal_members" },
  "own-owned-not-helper": { reach: "own", by: "owner_id", notThrough: "deal_members" },
  "own-named-not-helper": { reach: "own", by: "rep_id", notThrough: "deal_members" },
};
const ROW_ACTIONS: readonly RowAction[] = ["read", "update", "delete"];

function reachOf(word: string, cell: string): Reach {
  const found = REACHES[word];
  if (found === undefined) throw new Error(`"${word}" in "${cell}" is no reach`);
  return found;
}

/** One cell of the matrix, as the grants and the row limits it stands for. */
function read(cell: string): Cell {
  if (cell === "-") return { actions: [], rows: {} };
  const [head = "", ...own] = cell.split(";");
  const [letters = "", all] = head.split(":");
  const actions = [...letters].map((letter) => {
    const action = LETTERS[letter];
    if (action === undefined) throw new Error(`"${letter}" in "${cell}" is no right`);
    return action;
  });
  const rows: Rows = {};
  for (const action of ROW_ACTIONS) if (all !== undefined && actions.includes(action)) rows[action] = reachOf(all, cell);
  for (const piece of own) {
    const [key = "", word = ""] = piece.split("=");
    const action = ({ r: "read", u: "update", d: "delete" } as Record<string, RowAction>)[key];
    if (action === undefined || !actions.includes(action)) throw new Error(`"${piece}" in "${cell}" limits a right the cell does not give`);
    rows[action] = reachOf(word, cell);
  }
  return { actions, rows };
}

/** role → table → what the matrix says. */
const EXPECTED = new Map<RoleKey, Map<string, Cell>>(ROLES.map((role) => [role, new Map()]));
const MATRIX_TABLES: string[] = [];
for (const [refs, ...cells] of MATRIX) {
  if (cells.length !== ROLES.length) throw new Error(`the line of ${refs.join(", ")} has ${String(cells.length)} cells`);
  for (const ref of refs) {
    MATRIX_TABLES.push(ref);
    ROLES.forEach((role, i) => EXPECTED.get(role)?.set(ref, read(cells[i] ?? "-")));
  }
}

interface Limit {
  writable?: string[];
  writableValues?: Record<string, (string | number | boolean)[]>;
  writableFrom?: Record<string, (string | number | boolean)[]>;
  readable?: string[];
  creatable?: string[];
  creatableValues?: Record<string, (string | number | boolean)[]>;
  rows?: Rows;
}
interface Role {
  key: string;
  name: string;
  cloneFrom?: string;
  screensOnly?: boolean;
  permissions: string[];
  limits?: Record<string, Limit>;
  tables?: unknown;
}
interface Rules {
  stamp?: unknown;
  rollup?: unknown;
  formula?: unknown;
  sequence?: unknown;
  format?: unknown;
  code?: unknown;
  copy?: { mode?: string };
  personal?: boolean;
}
interface Column {
  ref: string;
  role?: string;
  rules?: Rules;
}
interface Move {
  to: string;
  roles?: string[];
}
interface StateAction {
  id: string;
  move?: { to: string };
  set?: Record<string, unknown>;
  ask?: string[];
  handOver?: boolean;
}
interface Table {
  ref: string;
  labelPlural?: Record<string, string>;
  private?: boolean;
  belongs?: unknown[];
  occupies?: unknown;
  columns: Column[];
  states?: { column: string; moves: Record<string, (string | Move)[]>; actions?: StateAction[] };
}
interface Page {
  ref: string;
  template: string;
  title: { key: string; fallback: string };
  titles?: Record<string, string>;
  nav: { group: string; icon: string; order: number; offRail?: true };
  module?: string;
  bindings?: Record<string, string>;
  config?: { board?: { column: string; columnsFrom?: { table: string; label: string; order?: string }; title?: string; totals?: { column: string; fn: string }[] } };
}
interface NavGroup {
  key: string;
  label: Record<string, string>;
  order: number;
}

const doc = manifest as unknown as { roles?: Role[]; pages: Page[]; navGroups?: NavGroup[]; requiredSchema: { tables: Table[] } };
const roles = doc.roles ?? [];
const tables = doc.requiredSchema.tables;
const tableOf = new Map(tables.map((table) => [table.ref, table]));
/** A records page per table (`pages`), and the boards beside them. */
const everyPage = doc.pages;
const pages = everyPage.filter((page) => page.template === "page-crud");
const boards = everyPage.filter((page) => page.template === "page-board");
/** The console's overviews: pages of cards, each card reading a table of its own. */
const dashboards = everyPage.filter((page) => page.template === "page-dashboard");
/** Every table a dashboard's cards read: a card's own, a team figure's targets. */
const tablesOfDashboard = (page: (typeof everyPage)[number]): string[] => {
  const items = ((page as unknown as { config?: { layout?: { items?: { config?: { binding?: { source?: { name?: string }; team?: { target?: { table?: string } } } } }[] } } }).config?.layout?.items ?? []);
  return [...new Set(items.flatMap((item) => [item.config?.binding?.source?.name, item.config?.binding?.team?.target?.table].filter((ref): ref is string => typeof ref === "string")))];
};
const groups = doc.navGroups ?? [];

function role(key: RoleKey): Role {
  const found = roles.find((candidate) => candidate.key === key);
  if (found === undefined) throw new Error(`the manifest has no role "${key}"`);
  return found;
}

/** The rights a role holds on a table, in the matrix's order (the personal-data right is read apart). */
function held(key: RoleKey, ref: string): Action[] {
  const grants = new Set(role(key).permissions);
  return (["read", "create", "update", "delete", "export", "import"] as const).filter((action) => grants.has(`table:@${ref}:${action}`));
}
const holds = (key: RoleKey, ref: string, action: Action): boolean => role(key).permissions.includes(`table:@${ref}:${action}`);
const limitOf = (key: RoleKey, ref: string): Limit | undefined => role(key).limits?.[ref];

/** A column Adminium writes by itself: a stamp, a copy it keeps true, a total, a figure, a number, a code. */
function workedOut(column: Column): boolean {
  const rules = column.rules ?? {};
  return rules.stamp !== undefined || rules.rollup !== undefined || rules.formula !== undefined || rules.sequence !== undefined || rules.format !== undefined || rules.code !== undefined || rules.copy?.mode === "always";
}
/** A column whose value a new row would carry as typed, whatever Adminium meant to write there. */
function typedWins(column: Column): boolean {
  const rules = column.rules ?? {};
  return rules.rollup !== undefined || rules.formula !== undefined || rules.sequence !== undefined || rules.format !== undefined || rules.code !== undefined;
}
const columnsOf = (ref: string): Column[] => tableOf.get(ref)?.columns ?? [];
/**
 * Columns that are Adminium's with no rule of their own to say so: the key of
 * the newest sent quote (written with the deal's quoted amount), and the team
 * a deal closed under (no stamp can fill it yet).
 */
const ALSO_ADMINIUMS: Record<string, readonly string[]> = { deals: ["quote_id", "closed_team"] };
const keptFromWriters = (ref: string): string[] => [...columnsOf(ref).filter(workedOut).map((c) => c.ref), ...(ALSO_ADMINIUMS[ref] ?? [])];
const keptFromMakers = (ref: string): string[] => [...columnsOf(ref).filter(typedWins).map((c) => c.ref), ...(ALSO_ADMINIUMS[ref] ?? [])];

const pageOfTable = new Map(pages.map((page) => [Object.values(page.bindings ?? {})[0] ?? "", page]));

/* ─────────────────────────────────────────────────────────────────────────── */
/*  THE CHECKS                                                                 */
/* ─────────────────────────────────────────────────────────────────────────── */

describe("the app brings nine roles", () => {
  it("names the nine, in the menu's order", () => {
    expect(roles.map((r) => r.key)).toEqual([...ROLES]);
    expect(Object.fromEntries(roles.map((r) => [r.key, r.name]))).toEqual(NAMES);
  });

  it("fits each installed name, crm-<key>, in the forty characters a role's slug holds", () => {
    for (const r of roles) expect(`${manifest.key}-${r.key}`.length, r.key).toBeLessThanOrEqual(40);
  });

  it("writes each role out whole: none copies another", () => {
    for (const r of roles) expect(r.cloneFrom, r.key).toBeUndefined();
  });

  it("lets the three roles Supply is for read seven of Inventory's tables, a few columns each, and write none; nobody else reaches the add-on", () => {
    // P16: the Supply screens read stock, orders and suppliers as Inventory keeps them. What a line or a supplier costs is not read.
    const SUPPLY_READS: Record<string, string[]> = {
      items: ["id", "name", "sku", "note", "unit", "active", "on_hand"],
      suppliers: ["id", "name", "lead_days", "active"],
      item_suppliers: ["id", "item_id", "supplier_id", "rank", "supplier_name"],
      stock_points: ["id", "item_id", "place_id", "on_hand", "available", "on_order", "reorder_level", "low", "item_active"],
      purchase_orders: ["id", "number", "supplier_id", "supplier_name", "status", "sent_on", "expected_on", "lead_days", "received_at"],
      po_lines: ["id", "po_id", "item_id", "item_name", "qty", "open_qty", "order_status"],
      // The scorecard: whose order a delivery was on, posted or not, the day it came, and whether and how late.
      receipts: ["id", "po_id", "status", "received_on", "late", "days_late"],
    };
    for (const r of roles) {
      const tables = (r as { tables?: { addOn: string; table: string; actions: string[]; limit?: { readable?: string[] } }[] }).tables?.filter((entry) => entry.addOn === "inventory");
      // The crew reads a line's name and unit, to load the van: nothing else of Inventory, and nothing it costs.
      if (r.key === "crew") {
        expect(tables, r.key).toEqual([{ addOn: "inventory", table: "items", actions: ["read"], limit: { readable: ["id", "name", "unit"] } }]);
        continue;
      }
      if (!["admin", "ops-manager", "read-only"].includes(r.key)) {
        expect(tables ?? [], r.key).toEqual([]);
        continue;
      }
      expect(Object.fromEntries((tables ?? []).map((entry) => [entry.table, entry.limit?.readable])), r.key).toEqual(SUPPLY_READS);
      for (const entry of tables ?? []) {
        expect(entry.addOn, r.key).toBe("inventory");
        expect(entry.actions, `${r.key} on ${entry.table}`).toEqual(["read"]);
      }
      // Each of them works in Supply: the grant has a screen to be read on.
      expect((r as { modules?: string[] }).modules, r.key).toContain("supply");
    }
  });

  it("lets every role that reads the aftercare calls read, of Forms' invitations, when a job's survey went and was answered, and nothing of who it went to", () => {
    const READS = ["id", "form_id", "record_table", "record_key", "class", "invited_at", "answered_at", "expires_at"];
    const readers: string[] = [];
    for (const r of roles) {
      const forms = ((r as { tables?: { addOn: string; table: string; actions: string[]; limit?: { readable?: string[] } }[] }).tables ?? []).filter((entry) => entry.addOn === "forms" && entry.table === "invitations");
      if (forms.length === 0) continue;
      readers.push(r.key);
      expect(forms, r.key).toEqual([{ addOn: "forms", table: "invitations", actions: ["read"], limit: { readable: READS } }]);
      // The calls the line sits on are theirs to read.
      for (const grant of ["table:@follow_ups:read", "table:@jobs:read"]) expect(r.permissions, r.key).toContain(grant);
    }
    expect(readers).toEqual(["admin", "sales-manager", "rep", "account-manager", "read-only"]);
    for (const personal of ["email", "name", "language", "person_table", "person_key", "token_hash", "company", "about"]) expect(READS).not.toContain(personal);
  });

  it("sends nobody past the dashboard while the app has no screen of its own", () => {
    // A role marked screens-only would open the staff side, which is still a placeholder,
    // and never the records pages below.
    for (const r of roles) expect(r.screensOnly, r.key).toBeUndefined();
  });

  it("grants only a table right, a page to view, and the app's staff screens", () => {
    const known = /^(table:@[a-z_]+:(read|create|update|delete|export|import|read_pii)|page:@[a-z][a-z0-9-]*:view|app:@:staff)$/;
    // Beside them, by name: a refund, the texts, the legal texts (plan 84) and the one page whose layout is the CRM admin's to change.
    const named = ["payments:@:refund", "texts:@:read", "texts:@:reply", "legal:@:edit", "page:@crm-cancellations:edit"];
    for (const r of roles) {
      expect(r.permissions.filter((grant) => !known.test(grant) && !named.includes(grant)), r.key).toEqual([]);
      expect(r.permissions.length, `${r.key} repeats a grant`).toBe(new Set(r.permissions).size);
      expect(r.permissions, r.key).toContain("app:@:staff");
    }
  });

  it("lets the CRM admin write and publish the legal texts, and nobody else; gives no role a page to change", () => {
    expect(roles.filter((r) => r.permissions.includes("legal:@:edit")).map((r) => r.key)).toEqual(["admin"]);
    const edits = roles.flatMap((r) => r.permissions.filter((grant) => /^page:@[a-z0-9-]+:edit$/.test(grant)).map((grant) => `${r.key}: ${grant}`));
    expect(edits).toEqual([]);
  });

  it("lets the CRM admin and the sales manager change only a cancellation's quote, its check and their note", () => {
    for (const key of ["admin", "sales-manager"] as const) {
      expect(role(key).permissions, key).toContain("table:@withdrawals:update");
      expect((role(key).limits as Record<string, { writable?: string[] }> | undefined)?.["withdrawals"]?.writable, key).toEqual(["order_id", "checked", "staff_note"]);
    }
  });

  it("lets the CRM admin and the sales manager give back what was paid online for a quote, and nobody else", () => {
    const refunders = roles.filter((r) => r.permissions.includes("payments:@:refund")).map((r) => r.key);
    expect(refunders).toEqual(["admin", "sales-manager"]);
  });

  it("lets the roles that log a call text from a deal, and the account manager read this app's conversations", () => {
    const of = (grant: string) => roles.filter((r) => r.permissions.includes(grant)).map((r) => r.key);
    const loggers = roles.filter((r) => r.permissions.includes("table:@activities:create")).map((r) => r.key);
    expect(of("texts:@:reply")).toEqual(["admin", "sales-manager", "rep"]);
    expect(of("texts:@:reply")).toEqual(loggers);
    // Answering holds reading: nobody is given both.
    expect(of("texts:@:read")).toEqual(["account-manager"]);
  });

  it("names only tables and pages the manifest declares", () => {
    const pageRefs = new Set(everyPage.map((page) => page.ref));
    for (const r of roles) {
      for (const grant of r.permissions) {
        const [kind, at] = grant.split(":");
        if (kind === "table") expect(tableOf.has((at ?? "").slice(1)), `${r.key}: ${grant}`).toBe(true);
        if (kind === "page") expect(pageRefs.has((at ?? "").slice(1)), `${r.key}: ${grant}`).toBe(true);
      }
      for (const ref of Object.keys(r.limits ?? {})) expect(tableOf.has(ref), `${r.key} limits ${ref}`).toBe(true);
    }
  });
});

describe("the matrix covers every table, and every table's every role", () => {
  it("lists each of the manifest's tables once", () => {
    expect(MATRIX_TABLES.length).toBe(new Set(MATRIX_TABLES).size);
    expect([...MATRIX_TABLES].sort()).toEqual(tables.map((table) => table.ref).sort());
    expect(MATRIX_TABLES).toHaveLength(80);
  });

  it("has nine roles by eighty tables: 720 cells", () => {
    let cells = 0;
    for (const key of ROLES) cells += EXPECTED.get(key)?.size ?? 0;
    expect(cells).toBe(720);
  });
});

describe("every cell of the matrix is what the manifest grants", () => {
  for (const key of ROLES) {
    it(`${key}: the rights on each table`, () => {
      const wrong: string[] = [];
      for (const ref of MATRIX_TABLES) {
        const want = EXPECTED.get(key)?.get(ref)?.actions ?? [];
        const got = held(key, ref);
        if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${ref}: holds [${got.join(" ")}], the matrix says [${want.join(" ")}]`);
      }
      expect(wrong).toEqual([]);
    });

    it(`${key}: the rows each read, update and delete reaches`, () => {
      const wrong: string[] = [];
      for (const ref of MATRIX_TABLES) {
        const want = EXPECTED.get(key)?.get(ref)?.rows ?? {};
        const got = limitOf(key, ref)?.rows ?? {};
        for (const action of ROW_ACTIONS) {
          if (JSON.stringify(got[action]) !== JSON.stringify(want[action])) {
            wrong.push(`${ref} ${action}: ${JSON.stringify(got[action] ?? "every row")}, the matrix says ${JSON.stringify(want[action] ?? "every row")}`);
          }
        }
      }
      expect(wrong).toEqual([]);
    });

    it(`${key}: no limit on a table it holds nothing on`, () => {
      for (const ref of Object.keys(role(key).limits ?? {})) expect(held(key, ref).length, `${key} limits ${ref}`).toBeGreaterThan(0);
    });
  }

  it("says whose a row is on every table a role reaches only some rows of", () => {
    for (const key of ROLES) {
      for (const [ref, limit] of Object.entries(role(key).limits ?? {})) {
        for (const action of ROW_ACTIONS) {
          const reach = limit.rows?.[action];
          if (reach === undefined || reach.reach === "all") continue;
          expect(tableOf.get(ref)?.belongs, `${key}: ${ref} ${action}`).toBeDefined();
        }
      }
    }
  });

  it("limits rows by a value only on a column that takes the value", () => {
    for (const key of ROLES) {
      for (const [ref, limit] of Object.entries(role(key).limits ?? {})) {
        for (const action of ROW_ACTIONS) {
          const condition = limit.rows?.[action]?.while;
          if (condition === undefined) continue;
          const column = columnsOf(ref).find((c) => c.ref === condition.column) as (Column & { enum?: string[] }) | undefined;
          expect(column, `${key}: ${ref}.${condition.column}`).toBeDefined();
          for (const value of condition.in) expect(column?.enum, `${key}: ${ref}.${condition.column}`).toContain(value);
        }
      }
    }
  });
});

describe("the four private tables are their two people's", () => {
  it("marks exactly those four private, and the two a person saves for herself", () => {
    expect(tables.filter((table) => table.private === true && !SAVED_TABLES.includes(table.ref)).map((table) => table.ref)).toEqual([...PRIVATE]);
    expect(tables.filter((table) => SAVED_TABLES.includes(table.ref)).map((table) => table.private)).toEqual([true, true]);
  });

  it("holds every right on a saved view or search to the person's own (the install's owner reads none of them)", () => {
    for (const r of roles) {
      for (const ref of SAVED_TABLES) {
        for (const action of ROW_ACTIONS) {
          if (holds(r.key as RoleKey, ref, action)) expect(limitOf(r.key as RoleKey, ref)?.rows?.[action], `${r.key}: ${ref} ${action}`).toEqual({ reach: "own" });
        }
      }
    }
  });

  it("gives nothing on them to any role but the sales manager and the rep", () => {
    for (const r of roles) {
      if (PRIVATE_ROLES.includes(r.key as RoleKey)) continue;
      for (const ref of PRIVATE) {
        expect(r.permissions.filter((grant) => grant.startsWith(`table:@${ref}:`) || grant === `page:@crm-${ref.replaceAll("_", "-")}:view`), `${r.key} on ${ref}`).toEqual([]);
        expect(r.limits?.[ref], `${r.key} limits ${ref}`).toBeUndefined();
      }
    }
  });

  it("holds each right the two roles have there to the person's own rows, and nothing wider", () => {
    for (const key of PRIVATE_ROLES) {
      for (const ref of PRIVATE) {
        const rows = limitOf(key, ref)?.rows ?? {};
        for (const action of ROW_ACTIONS) {
          if (holds(key, ref, action)) expect(rows[action], `${key}: ${ref} ${action}`).toEqual({ reach: "own" });
          else expect(rows[action], `${key}: ${ref} ${action}`).toBeUndefined();
        }
      }
    }
  });

  it("lets the rep read them and write nothing", () => {
    for (const ref of PRIVATE) expect(held("rep", ref), ref).toEqual(["read"]);
  });

  it("takes no file out of them, brings none in, and shows no personal column of them", () => {
    for (const r of roles) {
      for (const ref of PRIVATE) {
        for (const action of ["export", "import", "read_pii"]) expect(r.permissions, `${r.key}: ${ref}`).not.toContain(`table:@${ref}:${action}`);
      }
    }
  });
});

describe("a file out of a table is three roles' to take", () => {
  it("gives export to the CRM admin, the sales manager and Read-only, and to nobody else", () => {
    for (const r of roles) {
      const exports = r.permissions.filter((grant) => grant.endsWith(":export"));
      if (!EXPORTERS.includes(r.key as RoleKey)) expect(exports, r.key).toEqual([]);
    }
  });

  it("gives each of the three exactly the tables the matrix marks", () => {
    const of = (key: RoleKey) => role(key).permissions.filter((grant) => grant.endsWith(":export")).map((grant) => grant.split(":")[1]?.slice(1));
    expect(of("admin")).toEqual(["deals", "quotes", "quote_lines", "companies", "contacts"]);
    expect(of("sales-manager")).toEqual(["deals", "companies", "contacts"]);
    expect(of("read-only")).toEqual(["deals", "quotes", "quote_lines", "companies", "contacts"]);
  });

  it("brings a list in only where a role already types the rows one by one", () => {
    // Companies and contacts by the three who keep the book; enquiries (a trade show's leads) by the marketer and the CRM
    // admin; past deals by the CRM admin.
    const of = (key: RoleKey) => role(key).permissions.filter((grant) => grant.endsWith(":import")).map((grant) => grant.split(":")[1]?.slice(1));
    expect(of("admin")).toEqual(["companies", "contacts", "enquiries", "deals"]);
    expect(of("sales-manager")).toEqual(["companies", "contacts"]);
    expect(of("rep")).toEqual(["companies", "contacts"]);
    expect(of("marketer")).toEqual(["enquiries"]);
    for (const r of roles) {
      const brings = r.permissions.filter((grant) => grant.endsWith(":import"));
      if (!["admin", "sales-manager", "rep", "marketer"].includes(r.key)) expect(brings, r.key).toEqual([]);
      for (const grant of brings) expect(r.permissions, `${r.key}: ${grant}`).toContain(grant.replace(/:import$/, ":create"));
    }
    // The marketer reads no contact's address or phone, so a list of hers is never matched on one: she brings no contacts in.
    expect(holds("marketer", "contacts", "import")).toBe(false);
  });
});

describe("a personal column is shown to the roles that ring or write to the person", () => {
  it("marks personal only the columns the list below covers", () => {
    const marked = tables.filter((table) => table.columns.some((c) => c.rules?.personal === true)).map((table) => table.ref);
    expect(marked.sort()).toEqual(Object.keys(PERSONAL).sort());
  });

  it("gives the right to exactly the listed roles, each on a table it reads", () => {
    for (const r of roles) {
      const clear = r.permissions.filter((grant) => grant.endsWith(":read_pii")).map((grant) => grant.split(":")[1]?.slice(1) ?? "");
      const want = Object.entries(PERSONAL).filter(([, keys]) => keys.includes(r.key as RoleKey)).map(([ref]) => ref);
      expect(clear.sort(), r.key).toEqual(want.sort());
      for (const ref of clear) expect(r.permissions, `${r.key}: ${ref}`).toContain(`table:@${ref}:read`);
    }
  });
});

describe("one records page per table, under the heading of its part", () => {
  it("has a records page for each table, and one board beside them", () => {
    expect(everyPage).toHaveLength(tables.length + 1 + 2);
    expect(boards.map((page) => page.ref)).toEqual(["crm-pipeline"]);
    expect(dashboards.map((page) => page.ref)).toEqual(["crm-overview", "crm-approvals"]);
    expect(pages).toHaveLength(tables.length);
    expect(pages.map((page) => Object.values(page.bindings ?? {})).flat().sort()).toEqual(tables.map((table) => table.ref).sort());
    for (const page of pages) {
      expect(page.template, page.ref).toBe("page-crud");
      expect(Object.keys(page.bindings ?? {}), page.ref).toEqual(["rows"]);
      const rows = page.bindings?.["rows"] ?? "";
      expect(page.ref, page.ref).toBe(PAGES_NAMED_APART[rows] ?? `crm-${rows.replaceAll("_", "-")}`);
    }
  });

  it("titles each page as its table is named, in eight languages", () => {
    for (const page of pages) {
      const table = tableOf.get(page.bindings?.["rows"] ?? "");
      const titles: Record<string, string> = { "en-US": page.title.fallback, ...(page.titles ?? {}) };
      for (const locale of LOCALES) expect((titles[locale] ?? "").trim(), `${page.ref} in ${locale}`).not.toBe("");
      expect(titles, page.ref).toEqual(table?.labelPlural);
    }
  });

  it("puts each page under its part, and names each part in eight languages", () => {
    expect(groups.map((group) => group.key)).toEqual(PARTS.map(([key]) => key));
    expect(groups.map((group) => group.order)).toEqual(PARTS.map((_, i) => i + 1));
    for (const group of groups) {
      for (const locale of LOCALES) expect((group.label[locale] ?? "").trim(), `${group.key} in ${locale}`).not.toBe("");
    }
    // A page is under its part's heading, or in the section's first run (no heading: the console's twelve entries, P17) as its part's.
    for (const [key, refs] of PARTS) {
      // (Quotes' tables sit under Selling's heading: their part is Quotes, which waits for an add-on.)
      const headingOf = (page: (typeof pages)[number]): string | undefined => (page.nav.group !== "console" ? page.nav.group : page.module === "quotes" ? "selling" : page.module);
      const inGroup = pages.filter((page) => headingOf(page) === key);
      expect(inGroup.map((page) => page.bindings?.["rows"] ?? "").sort(), key).toEqual([...refs].sort());
    }
    // No two entries of a heading share a place in it, the board among them.
    for (const group of groups) {
      const orders = everyPage.filter((page) => page.nav.group === group.key).map((page) => page.nav.order);
      expect(new Set(orders).size, group.key).toBe(orders.length);
    }
    expect(PARTS.flatMap(([, refs]) => refs).sort()).toEqual(tables.map((table) => table.ref).sort());
  });

  for (const key of ROLES) {
    it(`${key}: a page for every table it reads, and no page of a table it cannot read`, () => {
      const reads = MATRIX_TABLES.filter((ref) => holds(key, ref, "read"));
      const viewed = role(key).permissions.filter((grant) => grant.startsWith("page:@") && grant.endsWith(":view")).map((grant) => grant.split(":")[1]?.slice(1) ?? "");
      // A page the role changes is a page on its menu.
      for (const grant of role(key).permissions.filter((one) => one.startsWith("page:@") && !one.endsWith(":view"))) expect(viewed, `${key}: ${grant}`).toContain(grant.split(":")[1]?.slice(1));
      // Every table the role reads has its page on the role's menu.
      for (const ref of reads) expect(viewed, `${key} reads ${ref} and has no page for it`).toContain(pageOfTable.get(ref)?.ref);
      // No page on the menu shows a table the role cannot read.
      for (const ref of viewed) {
        const page = everyPage.find((one) => one.ref === ref);
        // An overview's every card reads a table the role reads: a card the role cannot answer is no card for it.
        for (const table of page?.template === "page-dashboard" ? tablesOfDashboard(page) : [page?.bindings?.["rows"] ?? ""]) expect(holds(key, table, "read"), `${key} sees the page ${ref} and cannot read ${table}`).toBe(true);
      }
      // The console's Overview and Approvals: the CRM admin's, the sales manager's and Read-only's (the install's owner opens every page).
      const overviews = dashboards.filter((page) => viewed.includes(page.ref)).map((page) => page.ref);
      expect(overviews, key).toEqual(["admin", "sales-manager", "read-only"].includes(key) ? ["crm-overview", "crm-approvals"] : []);
      // A board is on the menu of exactly the roles that read its cards and its columns.
      const boarded = boards.filter((board) => holds(key, board.bindings?.["rows"] ?? "", "read") && holds(key, board.config?.board?.columnsFrom?.table ?? "", "read"));
      for (const board of boards) expect(viewed.includes(board.ref), `${key} and the board ${board.ref}`).toBe(boarded.includes(board));
      expect(viewed).toHaveLength(reads.length + boarded.length + overviews.length);
      // A role with a right on a table always reads it: no write into a table it cannot see.
      for (const ref of MATRIX_TABLES) if (held(key, ref).length > 0) expect(holds(key, ref, "read"), `${key} writes ${ref} unread`).toBe(true);
    });
  }

  it("counts each role's menu", () => {
    const menu = Object.fromEntries(ROLES.map((key) => [key, role(key).permissions.filter((grant) => grant.startsWith("page:@") && grant.endsWith(":view")).length]));
    expect(menu).toEqual({ admin: 79, "sales-manager": 65, rep: 62, "account-manager": 38, marketer: 8, "front-desk": 11, "ops-manager": 28, crew: 20, "read-only": 72 });
  });
});

describe("the pipeline is a board whose columns are the stages people keep", () => {
  const board = boards.find((page) => page.ref === "crm-pipeline")!;

  it("places a deal by its stage, heads a column with the stage's name in the stages' own order, and totals the deals' amounts", () => {
    expect(board.template).toBe("page-board");
    expect(board.bindings).toEqual({ rows: "deals" });
    expect(board.config).toEqual({
      // `only`: the pipeline is the open deals. A won or lost deal still names its stage, and is no card and in no header's figure.
      board: {
        column: "stage_id",
        // A heading carries its stage's odds (T31's `badge`), its count, the amount and the weighted value.
        columnsFrom: { table: "stages", label: "label", order: "position", badge: { column: "odds", as: "percent" } },
        title: "name",
        totals: [
          { column: "amount", fn: "sum" },
          { column: "weighted_value", fn: "sum" },
        ],
        only: { state: "open" },
        // A card: the company, whose it is, the amount, days in its stage (amber from 14, red from 30, as the screens'
        // sitting defaults: a card cannot read the settings), and when it is expected to close.
        // A second money line, the weighted value ("w"), and the days' unit ("in stage").
        card: {
          link: "company_id.name",
          person: "owner_id",
          amount: "amount",
          secondAmount: { column: "weighted_value", label: "w", labels: { "de-DE": "gew.", "fr-FR": "pond.", "da-DK": "vægt.", "cs-CZ": "váž.", "ar-EG": "مرجّح", "zh-CN": "加权", "zh-TW": "加權" } },
          daysSince: {
            column: "entered_stage_at",
            warnFrom: 14,
            alertFrom: 30,
            label: "in stage",
            labels: { "de-DE": "in der Phase", "fr-FR": "dans l’étape", "da-DK": "i fasen", "cs-CZ": "ve fázi", "ar-EG": "في المرحلة", "zh-CN": "在此阶段", "zh-TW": "在此階段" },
          },
          date: "expected_close",
        },
        // The toolbar: how many cards and their totals, over every card the reader reaches, and one person's cards.
        toolbar: { total: true, person: "owner_id" },
        note: {
          text: "Columns come from Stages",
          texts: {
            "de-DE": "Die Spalten kommen aus den Phasen",
            "fr-FR": "Les colonnes viennent des étapes",
            "da-DK": "Kolonnerne kommer fra faserne",
            "cs-CZ": "Sloupce pocházejí z fází",
            "ar-EG": "تأتي الأعمدة من المراحل",
            "zh-CN": "列来自阶段表",
            "zh-TW": "欄位來自階段表",
          },
          href: "/p/crm-stages",
        },
      },
    });
    // Every role that opens the board reads what its cards show: the company and the stage's odds.
    for (const key of ROLES.filter((one) => role(one).permissions.includes("page:@crm-pipeline:view"))) for (const table of ["companies", "stages"]) expect(holds(key, table, "read"), `${key} ${table}`).toBe(true);
    expect((tableOf.get("deals") as unknown as { states: { column: string; initial: string } }).states).toMatchObject({ column: "state", initial: "open" });
    // The stage is a link to the table the columns come from, and the total is the amount Adminium keeps (the newest sent quote, else what was typed).
    const column = (table: string, ref: string) => tableOf.get(table)?.columns.find((c) => c.ref === ref) as unknown as { type: string; references?: string; rules?: { formula?: unknown } };
    expect(column("deals", "stage_id")).toMatchObject({ type: "fk", references: "stages" });
    expect(column("deals", "amount").rules?.formula).toEqual({ coalesce: [{ coalesce: ["quoted_amount", "typed_amount"] }, 0] });
  });

  it("sits beside the deals list, named in eight languages", () => {
    const deals = pages.find((page) => page.ref === "crm-deals")!;
    // The section's first run: Overview, Pipeline, Deals.
    expect([board.nav.group, board.nav.order]).toEqual([deals.nav.group, deals.nav.order - 1]);
    const titles: Record<string, string> = { "en-US": board.title.fallback, ...(board.titles ?? {}) };
    expect(Object.keys(titles).sort()).toEqual([...LOCALES].sort());
    for (const locale of LOCALES) expect((titles[locale] ?? "").trim(), locale).not.toBe("");
  });

  it("lets a column be added by whoever keeps the stages, and a card be moved by whoever may change the deal's stage", () => {
    expect(ROLES.filter((key) => holds(key, "stages", "create"))).toEqual(["admin", "sales-manager"]);
    for (const key of ["sales-manager", "rep"] as const) {
      expect(holds(key, "deals", "update"), key).toBe(true);
      expect(limitOf(key, "deals")?.writable, key).toContain("stage_id");
    }
  });
});

describe("a discount is approved by the sales manager or the CRM admin, and by nobody else", () => {
  const others = ROLES.filter((key) => key !== "admin" && key !== "sales-manager" && holds(key, "quotes", "update"));

  it("holds every other role that changes a quote to asking", () => {
    expect(others).toEqual(["rep"]);
    for (const key of others) {
      const limit = limitOf(key, "quotes");
      expect(limit?.writable, key).toContain("approval");
      expect(limit?.writable, key).toContain("ask_reason");
      expect(limit?.writableValues, key).toEqual({ approval: ["asked"] });
      // The decision's note is the decider's, and the threshold a version was made under is nobody's to lower.
      for (const column of ["decision_note", "threshold_pct"]) expect(limit?.writable, `${key}: ${column}`).not.toContain(column);
    }
  });

  it("leaves a quote's threshold to the settings: no role writes it, the sales manager and CRM admin included", () => {
    // Set to 100 on her own deal's quote, a manager would need no approval at all, round the guard on deciding her own.
    for (const key of ROLES) {
      const limit = limitOf(key, "quotes");
      for (const list of ["writable", "creatable"] as const) expect((limit?.[list] ?? []) as string[], `${key} ${list}`).not.toContain("threshold_pct");
    }
  });

  it("holds a quote they make to the same: never approved from the start, never sent from the start", () => {
    for (const key of ROLES.filter((k) => k !== "admin" && k !== "sales-manager" && holds(k, "quotes", "create"))) {
      const limit = limitOf(key, "quotes");
      expect(limit?.creatable, key).toBeDefined();
      expect(limit?.creatableValues, key).toEqual({ approval: ["none", "asked"] });
      for (const column of ["status", "decision_note", "threshold_pct"]) expect(limit?.creatable, `${key}: ${column}`).not.toContain(column);
    }
  });

  it("leaves the two buttons to the roles that may set what they set", () => {
    const actions = tableOf.get("quotes")?.states?.actions ?? [];
    for (const id of ["approve", "refuse"]) {
      const sets = actions.find((action) => action.id === id)?.set?.["approval"];
      expect(sets, id).toBeDefined();
      for (const key of others) expect(limitOf(key, "quotes")?.writableValues?.["approval"], `${key} presses ${id}`).not.toContain(sets);
      for (const key of ["admin", "sales-manager"] as const) {
        expect(holds(key, "quotes", "update"), key).toBe(true);
        expect(limitOf(key, "quotes")?.writableValues, key).toBeUndefined();
      }
    }
    expect(limitOf("sales-manager", "quotes")?.writable).toContain("decision_note");
  });
});

describe("a time sheet is signed off or sent back by the operations manager or the CRM admin", () => {
  const sheet = tableOf.get("time_sheets");
  const movesOf = (from: string): Move[] => (sheet?.states?.moves[from] ?? []).map((move) => (typeof move === "string" ? { to: move } : move));

  it("keeps the two moves for that role, and no other move of the app for any role", () => {
    const kept: string[] = [];
    for (const table of tables) {
      for (const [from, moves] of Object.entries(table.states?.moves ?? {})) {
        for (const move of moves) if (typeof move === "object" && move.roles !== undefined) kept.push(`${table.ref}: ${from} → ${move.to} [${move.roles.join(", ")}]`);
      }
    }
    expect(kept).toEqual(["time_sheets: sent → signed-off [ops-manager, admin]", "time_sheets: sent → sent-back [ops-manager, admin]"]);
    expect(movesOf("sent").map((move) => move.to)).toEqual(["signed-off", "sent-back"]);
  });

  it("lets her (and the CRM admin) write the state and the note, from a sent sheet, and nothing else of it", () => {
    for (const role of ["ops-manager", "admin"] as const) {
      expect(limitOf(role, "time_sheets"), role).toEqual({
        writable: ["state", "sent_back_note"],
        writableValues: { state: ["signed-off", "sent-back"] },
        writableFrom: { state: ["sent"] },
      });
      expect(held(role, "time_sheet_lines"), role).toEqual(["read"]);
    }
  });

  it("lets the crew change a sheet only while it is open or sent back, and only send it", () => {
    const limit = limitOf("crew", "time_sheets");
    expect(limit?.writable).toEqual(["week_of", "state"]);
    expect(limit?.writableValues).toEqual({ state: ["sent"] });
    expect(limit?.writableFrom).toEqual({ state: ["open", "sent-back"] });
    // A new sheet starts open: its state is not the crew's to choose.
    expect(limit?.creatable).toEqual(["user_id", "week_of"]);
  });

  it("locks a sheet's lines with the sheet, for everybody", () => {
    expect((sheet?.states as unknown as { lock: { when: string[] }; children: Record<string, unknown> }).lock.when).toEqual(["sent", "signed-off"]);
    expect((sheet?.states as unknown as { children: Record<string, unknown> }).children).toEqual({ time_sheet_lines: { via: "sheet_id", lock: true } });
  });

  it("gives no other role a change of a time sheet or of its lines", () => {
    for (const key of ROLES) {
      if (key === "ops-manager" || key === "crew") continue;
      for (const ref of ["time_sheets", "time_sheet_lines"]) for (const action of ["create", "update", "delete"] as const) expect(holds(key, ref, action), `${key}: ${ref} ${action}`).toBe(key === "admin" && ref === "time_sheets" && action === "update");
    }
  });
});

describe("the field crew writes what the day asks of it", () => {
  it("ticks the four ticks of a visit and changes nothing else of it", () => {
    expect(limitOf("crew", "job_visits")?.writable).toEqual(["tick_loaded", "tick_arrived", "tick_done", "tick_cleared"]);
    expect(held("crew", "job_visits")).toEqual(["read", "update"]);
  });

  it("names, for every row it makes and every row it changes, the columns it may fill", () => {
    for (const ref of MATRIX_TABLES) {
      if (holds("crew", ref, "create")) expect(limitOf("crew", ref)?.creatable, `${ref} (create)`).toBeDefined();
      if (holds("crew", ref, "update")) expect(limitOf("crew", ref)?.writable, `${ref} (update)`).toBeDefined();
    }
  });

  it("never moves a row it reaches to another job, another visit or another crew", () => {
    for (const ref of ["snags", "delivery_notes", "delivery_note_lines"]) {
      for (const column of ["job_id", "visit_id", "crew_id", "note_id"]) expect(limitOf("crew", ref)?.writable, `${ref}.${column}`).not.toContain(column);
    }
    expect(limitOf("crew", "snags")?.writable).not.toContain("stops_sign_off");
  });

  it("holds nothing on a company, a contact, a deal, a quote or a job", () => {
    for (const ref of ["companies", "contacts", "deals", "quotes", "quote_lines", "jobs", "deal_marks", "follow_ups", "feedback", "complaints"]) expect(held("crew", ref), ref).toEqual([]);
  });
});

describe("the settings are the CRM admin's, and the Selling keys the sales manager's too", () => {
  it("lets only those two change the settings row", () => {
    expect(ROLES.filter((key) => holds(key, "settings", "update"))).toEqual(["admin", "sales-manager"]);
    expect(limitOf("admin", "settings")).toBeUndefined();
    expect(limitOf("sales-manager", "settings")).toEqual({ writable: SELLING_KEYS });
    for (const key of ROLES) for (const action of ["create", "delete"] as const) expect(holds(key, "settings", action), `${key} ${action}`).toBe(false);
  });
});

describe("a hand-over button is pressed by a role that may change the row", () => {
  const buttons = tables.flatMap((table) => (table.states?.actions ?? []).filter((action) => action.handOver === true).map((action) => ({ table, action })));

  it("lists every such button of the manifest", () => {
    // A new button (a deal's, a follow-up's) joins HAND_OVERS with the roles that press it.
    expect(buttons.map(({ table, action }) => `${table.ref}.${action.id}`)).toEqual(Object.keys(HAND_OVERS));
  });

  it("gives each listed role the update, and the state and the person the button writes", () => {
    for (const { table, action } of buttons) {
      const pressers = HAND_OVERS[`${table.ref}.${action.id}`] ?? [];
      expect(ROLES.filter((key) => holds(key, table.ref, "update")), `${table.ref}.${action.id}`).toEqual([...pressers]);
      for (const key of pressers) {
        const writable = limitOf(key, table.ref)?.writable;
        if (writable === undefined) continue;
        for (const column of [table.states?.column ?? "", ...(action.ask ?? [])]) expect(writable, `${key}: ${table.ref}.${column}`).toContain(column);
        // A role held to some states still makes the button's move (the front desk passes an enquiry on, and claims none).
        const allowed = limitOf(key, table.ref)?.writableValues?.[table.states?.column ?? ""];
        if (allowed !== undefined && "move" in action) expect(allowed, key).toContain((action as { move: { to: string } }).move.to);
      }
    }
  });
});

describe("nobody but the CRM admin types what Adminium works out", () => {
  // A copy is kept true and is not a lock; a stamp fires when its moment comes and not after;
  // a number and a code a writer sends win over the ones Adminium would make.
  it("keeps every worked-out column out of each other role's update", () => {
    const open: string[] = [];
    for (const key of ROLES) {
      if (key === "admin") continue;
      for (const ref of MATRIX_TABLES) {
        if (!holds(key, ref, "update")) continue;
        const worked = keptFromWriters(ref);
        if (worked.length === 0) continue;
        const writable = limitOf(key, ref)?.writable;
        if (writable === undefined) open.push(`${key} writes all of ${ref}, with ${worked.join(", ")}`);
        else for (const column of worked) if (writable.includes(column)) open.push(`${key} may write ${ref}.${column}`);
      }
    }
    expect(open).toEqual([]);
  });

  it("keeps a total, a figure, a number and a code out of each other role's new row", () => {
    const open: string[] = [];
    for (const key of ROLES) {
      if (key === "admin") continue;
      for (const ref of MATRIX_TABLES) {
        if (!holds(key, ref, "create")) continue;
        const kept = keptFromMakers(ref);
        if (kept.length === 0) continue;
        const creatable = limitOf(key, ref)?.creatable;
        if (creatable === undefined) open.push(`${key} makes ${ref} whole, with ${kept.join(", ")}`);
        else for (const column of kept) if (creatable.includes(column)) open.push(`${key} may give a new ${ref} its ${column}`);
      }
    }
    expect(open).toEqual([]);
  });

  it("names only columns the table has, and a limit only beside the right it narrows", () => {
    for (const key of ROLES) {
      for (const [ref, limit] of Object.entries(role(key).limits ?? {})) {
        const has = new Set(columnsOf(ref).map((c) => c.ref));
        for (const list of [limit.writable, limit.creatable, limit.readable]) for (const column of list ?? []) expect(has.has(column), `${key}: ${ref}.${column}`).toBe(true);
        if (limit.writable !== undefined) expect(holds(key, ref, "update"), `${key}: ${ref} writable`).toBe(true);
        if (limit.creatable !== undefined) expect(holds(key, ref, "create"), `${key}: ${ref} creatable`).toBe(true);
        if (limit.readable !== undefined) expect(holds(key, ref, "read"), `${key}: ${ref} readable`).toBe(true);
        // The key is Adminium's on every table.
        for (const list of [limit.writable, limit.creatable]) expect(list ?? [], `${key}: ${ref}`).not.toContain("id");
      }
    }
  });

  it("gives no role a write of a deal's mark: the copy is kept true by nobody writing it", () => {
    for (const key of ROLES) expect(held(key, "deal_marks").filter((action) => action !== "read"), key).toEqual([]);
  });
});

describe("a listing a table is read through is not a way in", () => {
  // A table is reached through `deal_members`, `thread_members`, `crew_members` and `covers`: whoever
  // may write themselves into one of those reaches the rows behind it. A new row there is held by its
  // link (it names a deal or a conversation its writer reaches), so the role must read that table in part.
  it("lets a role add a person to a deal or a conversation only where it reads that table in part", () => {
    for (const [listing, parent] of [["deal_members", "deals"], ["thread_members", "threads"]] as const) {
      for (const key of ROLES) {
        if (!holds(key, listing, "create") || key === "admin") continue;
        expect(limitOf(key, parent)?.rows?.read, `${key} adds to ${listing} and reads all of ${parent}`).toBeDefined();
      }
    }
    // The CRM admin reads every deal already, and conversations only as their own.
    expect(limitOf("admin", "threads")?.rows?.read).toEqual({ reach: "own" });
  });

  it("leaves who is on a deal to the deal's owner and to who leads her", () => {
    // A member's row is the deal's owner's: the column is a copy of the deal's, kept as the deal changes hands.
    // Adminium then lets a writer held to some rows hang one only under a deal that names them (or somebody they
    // lead): a helper, or whoever covers for the owner, adds nobody, and the owner removes whoever was added.
    expect(tableOf.get("deal_members")?.belongs).toEqual([{ column: "deal_owner_id", set: "team" }, { via: "deal_id" }]);
    expect(columnsOf("deal_members").find((c) => c.ref === "deal_owner_id")?.rules).toEqual({ staff: true, copy: { via: "deal_id", from: "owner_id", mode: "always", follow: true } });
    // Everybody on a deal reads who else is on it; only its owner's side changes that. A new row is given the deal, the person and a note.
    const own = { reach: "own", by: "deal_owner_id" };
    const team = { reach: "team", by: "deal_owner_id" };
    expect(limitOf("rep", "deal_members")).toEqual({ writable: ["user_id", "role_note"], creatable: ["deal_id", "user_id", "role_note"], rows: { read: { reach: "own" }, update: own, delete: own } });
    expect(limitOf("sales-manager", "deal_members")).toEqual({ writable: ["user_id", "role_note"], creatable: ["deal_id", "user_id", "role_note"], rows: { read: { reach: "team", via: "deal_id", by: "owner_id" }, update: team, delete: team } });
    // Nobody but the CRM admin moves a member's row to another deal.
    for (const key of ROLES) if (key !== "admin" && holds(key, "deal_members", "update")) expect(limitOf(key, "deal_members")?.writable, key).not.toContain("deal_id");
    expect(ROLES.filter((key) => holds(key, "deal_members", "create"))).toEqual(["admin", "sales-manager", "rep"]);
  });

  it("opens the app's own screens outside the dashboard's frame", () => {
    expect((manifest as unknown as { frontends: { side: string; placement?: string }[] }).frontends).toMatchObject([{ side: "staff", placement: "external" }, { side: "customer" }]);
  });

  it("lets a member of a conversation add a colleague, and change no row there but their own", () => {
    expect(tableOf.get("thread_members")?.belongs).toEqual([{ column: "user_id", set: "anyone" }, { via: "thread_id" }]);
    for (const key of ROLES) {
      if (!holds(key, "thread_members", "update")) continue;
      expect(limitOf(key, "thread_members")?.rows?.update, key).toEqual({ reach: "own", by: "user_id" });
      expect(holds(key, "thread_members", "delete"), key).toBe(false);
    }
    // Nobody changes a conversation once made, nor removes a message's row; a message changes only its state (by its button).
    for (const key of ROLES) for (const action of ["update", "delete"] as const) expect(holds(key, "threads", action), `${key}: threads`).toBe(false);
    for (const key of ROLES) expect(holds(key, "messages", "delete"), `${key}: messages`).toBe(false);
    for (const key of ROLES) if (holds(key, "messages", "update")) expect(limitOf(key, "messages")?.writable, key).toEqual(["state"]);
  });

  it("lets a manager write cover for the people they lead, and for nobody else's rep", () => {
    // The rep away and whoever covers are both the cover's own people, and a writer held to their
    // team names in either place only themselves or somebody they lead (the critique's A9: a manager
    // lends a book inside her own teams, never to anybody on the staff). The CRM admin names anybody.
    expect(tableOf.get("covers")?.belongs).toEqual([
      { column: "owner_id", set: "team" },
      { column: "cover_id", set: "team" },
    ]);
    // One person's book is lent once at a time; an empty end runs until further notice.
    expect(tableOf.get("covers")?.occupies).toEqual({ resource: "owner_id", day: "starts_on", until: "ends_on" });
    expect(ROLES.filter((key) => held(key, "covers").some((action) => action !== "read"))).toEqual(["admin", "sales-manager"]);
    expect(limitOf("sales-manager", "covers")?.rows).toEqual({ update: { reach: "team", by: "owner_id" }, delete: { reach: "team", by: "owner_id" } });
    // Everybody who holds the table still reads every cover.
    for (const key of ROLES) expect(limitOf(key, "covers")?.rows?.read, key).toBeUndefined();
  });

  it("leaves a crew's people to the operations manager and the CRM admin", () => {
    expect(ROLES.filter((key) => held(key, "crew_members").some((action) => action !== "read"))).toEqual(["admin", "ops-manager"]);
  });
});

describe("what a role is kept from, column by column", () => {
  it("keeps who counts as a customer, and the moment a person was offered a way to say no, the server's", () => {
    // A contact's count of won deals is Adminium's: no role types it, on a change or on a new contact (a total a new row
    // brings would stand until a deal of theirs moves).
    for (const key of ROLES) {
      if (key === "admin") continue;
      for (const [ref, columns] of [["contacts", ["won_deals", "opt_out_offered_at", "unsubscribed_at"]], ["enquiries", ["opt_out_offered_at"]]] as const) {
        if (holds(key, ref, "update")) for (const column of columns) expect(limitOf(key, ref)?.writable ?? [column], `${key}: ${ref}.${column}`).not.toContain(column);
      }
      if (holds(key, "contacts", "create")) expect(limitOf(key, "contacts")?.creatable ?? ["won_deals"], key).not.toContain("won_deals");
      if (holds(key, "contacts", "update")) expect(limitOf(key, "contacts")?.writable, key).toContain("may_email");
    }
    // The mark is a strict stamp: whatever a writer sends for it, the CRM admin and a file included, the server drops.
    for (const ref of ["contacts", "enquiries"]) {
      expect((columnsOf(ref).find((c) => c.ref === "opt_out_offered_at")?.rules as { stamp?: { strict?: boolean } } | undefined)?.stamp?.strict, ref).toBe(true);
    }
  });

  it("shows the count of won deals only to a role that reads every deal: a stored total is every row's", () => {
    // A rep reads her own deals, a manager her team's, the account manager the won ones and his own: a count over every
    // deal of a contact would tell each of them of deals they cannot open. Whoever reads every deal, or none, sees it.
    for (const key of ROLES) {
      if (!holds(key, "contacts", "read")) continue;
      const someDeals = limitOf(key, "deals")?.rows?.read !== undefined;
      const readable = limitOf(key, "contacts")?.readable;
      if (someDeals) {
        expect(readable, key).toBeDefined();
        expect([...(readable ?? []), "id", "retry_key", "won_deals"].sort(), key).toEqual(columnsOf("contacts").map((c) => c.ref).sort());
      } else expect(readable, key).toBeUndefined();
    }
    expect(ROLES.filter((key) => limitOf(key, "contacts")?.readable !== undefined)).toEqual(["sales-manager", "rep", "account-manager"]);
  });

  it("shows a rep a new starter and her patch, and not the target she was given", () => {
    // A rep reads their own target and nobody else's.
    expect(limitOf("rep", "targets")?.rows).toEqual({ read: { reach: "own" } });
    expect(limitOf("rep", "starters")?.readable).toEqual(["name", "starts_on", "manager_id", "user_id", "patch"]);
  });

  it("lets the marketer put an enquiry in the inbox, and not hand it to anybody", () => {
    const creatable = limitOf("marketer", "enquiries")?.creatable ?? [];
    expect(creatable.length).toBeGreaterThan(0);
    for (const column of ["state", "claimed_by_id", "passed_to_id", "deal_id", "rung_at", "received_at"]) expect(creatable, column).not.toContain(column);
    expect(held("marketer", "enquiries")).toEqual(["read", "create", "import"]);
  });

  it("lets a rep tick an onboarding step done, and rewrite none", () => {
    expect(held("rep", "starter_steps")).toEqual(["read", "update"]);
    expect(limitOf("rep", "starter_steps")).toEqual({ writable: ["done"], rows: { update: { reach: "own" } } });
  });

  it("lets the front desk name no deal: it reads none", () => {
    expect(held("front-desk", "deals")).toEqual([]);
    for (const ref of ["enquiries", "showroom_bookings"]) {
      const limit = limitOf("front-desk", ref);
      if (holds("front-desk", ref, "update")) expect(limit?.writable ?? ["deal_id"], ref).not.toContain("deal_id");
      if (holds("front-desk", ref, "create")) expect(limit?.creatable ?? ["deal_id"], ref).not.toContain("deal_id");
    }
  });

  it("reads columns apart only where the list above says so", () => {
    const apart = ROLES.flatMap((key) => Object.entries(role(key).limits ?? {}).filter(([, limit]) => limit.readable !== undefined).map(([ref]) => `${key}: ${ref}`));
    expect(apart).toEqual(["sales-manager: contacts", "rep: contacts", "rep: starters", "rep: covers", "account-manager: contacts", "account-manager: covers", "account-manager: quotes", "marketer: deal_marks", "ops-manager: deals", "crew: delivery_notes", "crew: deal_stock_needs", "read-only: quotes", "read-only: covers"]);
    // A crew member reads the notes of his crew's visits, not the totals Adminium keeps of every line (a line is reached by
    // its own crew, so a total over another crew's lines would show through): he counts his lines himself.
    expect(limitOf("crew", "delivery_notes")?.readable).not.toContain("ordered");
    // Of a won deal, the operations manager reads what "jobs still to make" names, and no amount, company or owner.
    expect(limitOf("ops-manager", "deals")?.readable).toEqual(["id", "name", "state", "closed_on", "job_count"]);
  });

  it("shows the marketer that a company has an open deal, and nothing of the deal", () => {
    expect(held("marketer", "deal_marks")).toEqual(["read"]);
    expect(limitOf("marketer", "deal_marks")).toEqual({ readable: ["company_id", "state"] });
    expect(held("marketer", "deals")).toEqual([]);
  });

  it("keeps a quote's link code to the three who hand it to the customer", () => {
    // Whoever reads the code can open the customer's page, and accept there in the customer's name.
    for (const key of ROLES) {
      if (!holds(key, "quotes", "read")) continue;
      const readable = limitOf(key, "quotes")?.readable;
      if (["admin", "sales-manager", "rep"].includes(key)) expect(readable, key).toBeUndefined();
      else {
        expect(readable, key).not.toContain("share_code");
        expect([...(readable ?? []), "id", "share_code", "retry_key"].sort(), key).toEqual(columnsOf("quotes").map((c) => c.ref).sort());
      }
    }
  });

  it("shows why somebody is away only to who writes the cover", () => {
    for (const key of ROLES) {
      if (!holds(key, "covers", "read")) continue;
      const readable = limitOf(key, "covers")?.readable;
      if (holds(key, "covers", "create")) expect(readable, key).toBeUndefined();
      else expect(readable, key).toEqual(["owner_id", "cover_id", "starts_on", "ends_on"]);
    }
  });
});

#!/usr/bin/env node
/**
 * THE TWO-ENGINE UPGRADE: the released CRM installed under the Adminium it ran on, that Adminium upgraded in place, and
 * only then the CRM updated to this build, on SQLite, Postgres and MySQL (each with its URL set).
 *
 * The other proofs run inside one Adminium checkout; this one boots two BUILT Adminiums as an owner runs them, each
 * `adminium start` (`apps/server/dist/cli/index.js`) on the same data directory, secret and database:
 *
 *  1. Adminium 0.3.42 (`CRM_FROM_ADMINIUM`, built) with the released 0.2.4 (read from its tag, or the commit
 *     `CRM_RELEASE_REFS=0.2.4=<commit>` names), Invoices and Inventory as an install had them (`CRM_ADD_ONS_BEFORE`,
 *     built), the Showroom left off, and the sample; the owner types a deal, a quote sent and one accepted, follow-ups
 *     on a deal and on none, and switches two rules on and one off;
 *  2. that server stopped, and Adminium 0.3.91 (`ADMINIUM_REPO`, built) started on the same data: every row of every
 *     table, every part's and rule's switch as they were, the app still 0.2.4;
 *  3. this build (0.2.11) uploaded and the update asked for: it names the CRM admin's right to the legal texts and the
 *     two roles' refunds (`ROLE_GRANTS_ADDED`), the quote link's wider entry (`PUBLIC_WIDER`) and the grants of add-ons'
 *     tables it widens (`roleTables`) before anything moves, and goes when the owner allows them (and the public access
 *     it adds);
 *  4. after it: every row of every table that was there as it was, the cancellations table empty, "Sells to consumers
 *     in the EU" off and the consumer parts not shown, every switch as it was; and the owner sends a new version of the
 *     sent quote, which withdraws the one it replaces.
 *
 *   ADMINIUM_REPO=… CRM_FROM_ADMINIUM=… CRM_ADD_ONS_BEFORE=… node proofs/crm-upgrade.mjs
 *
 * Ports: `CRM_UPGRADE_PORT` (5790 unless set), one per engine from there. Each engine's database is its own and dropped
 * at the end. Exits non-zero on the first thing that does not hold.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const home = (path) => (path?.startsWith("~/") ? join(process.env.HOME ?? "", path.slice(2)) : (path ?? ""));
const NEW = home(process.env.ADMINIUM_REPO);
const OLD = home(process.env.CRM_FROM_ADMINIUM);
const BEFORE = home(process.env.CRM_ADD_ONS_BEFORE);
const PORT = Number(process.env.CRM_UPGRADE_PORT ?? 5790);
const FROM = "0.2.4";
const REFS = Object.fromEntries((process.env.CRM_RELEASE_REFS ?? "").split(",").filter((pair) => pair.includes("=")).map((pair) => pair.split("=", 2)));
const OWNER = { email: "owner@crm.test", name: "Ava Reyes", password: "upgrade-owner-password-1" };
const log = (message) => console.log(`[crm-upgrade] ${message}`);

for (const [name, repo] of [["ADMINIUM_REPO", NEW], ["CRM_FROM_ADMINIUM", OLD]]) {
  if (!existsSync(join(repo, "apps", "server", "dist", "cli", "index.js"))) throw new Error(`${name} must name a BUILT Adminium checkout (no apps/server/dist/cli/index.js in "${repo}")`);
}
for (const key of ["invoices", "inventory"]) if (!existsSync(join(BEFORE, "packages", key, "manifest.json"))) throw new Error(`CRM_ADD_ONS_BEFORE must name the add-ons as released, built (no packages/${key} in "${BEFORE}")`);
const versionOf = (repo) => JSON.parse(readFileSync(join(repo, "apps", "server", "package.json"), "utf8")).version;
log(`from Adminium ${versionOf(OLD)} to ${versionOf(NEW)}; the CRM from ${FROM} to this build`);

// ── packages, as an owner uploads them ──────────────────────────────────────────────────────────────────────────────

function tarball(files) {
  const BLOCK = 512;
  const members = [];
  const put = (block, at, length, value) => Buffer.from(value, "latin1").subarray(0, length).copy(block, at);
  for (const [path, content] of Object.entries(files)) {
    const body = Buffer.isBuffer(content) ? content : Buffer.from(content);
    if (path.length > 92) throw new Error(`a path too long for the package: ${path}`);
    const header = Buffer.alloc(BLOCK);
    put(header, 0, 100, `package/${path}`);
    put(header, 100, 8, "0000644\0");
    put(header, 124, 12, `${body.length.toString(8).padStart(11, "0")}\0`);
    put(header, 136, 12, "00000000000\0");
    put(header, 156, 1, "0");
    put(header, 257, 6, "ustar\0");
    put(header, 263, 2, "00");
    header.fill(0x20, 148, 156);
    let sum = 0;
    for (const byte of header) sum += byte;
    put(header, 148, 8, `${sum.toString(8).padStart(6, "0")}\0 `);
    members.push(header, body, Buffer.alloc((BLOCK - (body.length % BLOCK)) % BLOCK));
  }
  members.push(Buffer.alloc(BLOCK * 2));
  return gzipSync(Buffer.concat(members), { mtime: 0 });
}
const sha512 = (bytes) => `sha512-${createHash("sha512").update(bytes).digest("base64")}`;

/** An add-on of a built checkout: its manifest and every file of its package the manifest names. */
function addOnPackage(repo, key) {
  const root = join(repo, "packages", key);
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  const addOn = manifest.addOn ?? {};
  const named = [...(addOn.provides ?? []).map((one) => one.server), ...(addOn.pages ?? []).map((one) => one.client), ...(addOn.slots ?? []).map((one) => one.client), manifest.sampleData?.file];
  const files = { "manifest.json": JSON.stringify(manifest), "package.json": JSON.stringify({ name: `@adminiumjs/add-on-${key}`, version: manifest.version }), "dist/client.js": "export const register = () => {};" };
  for (const path of new Set(named.filter((one) => typeof one === "string"))) files[path] = readFileSync(join(root, path));
  return { key, version: manifest.version, bytes: tarball(files) };
}

const PAGES = { "staff/index.html": "<!doctype html><html><body></body></html>", "customer/index.html": "<!doctype html><html><body></body></html>" };
const git = (...args) => execFileSync("git", ["-C", APP, ...args], { maxBuffer: 1 << 30 });
/** The released 0.2.4 as its tag holds it: the manifest and every file under `seeds/`. */
function released() {
  const ref = REFS[FROM] ?? `v${FROM}`;
  const manifest = JSON.parse(git("show", `${ref}:manifest.json`).toString("utf8"));
  assert.equal(manifest.version, FROM);
  const files = { "manifest.json": JSON.stringify(manifest), ...PAGES };
  for (const path of git("ls-tree", "-r", "--name-only", ref, "seeds/").toString("utf8").split("\n").filter(Boolean)) files[path] = git("show", `${ref}:${path}`);
  return { manifest, bytes: tarball(files) };
}
/** This build: the whole app, cut by the app's own script. */
async function thisBuild() {
  const { stageFiles } = await import(pathToFileURL(join(APP, "scripts", "stage-manifest.mjs")).href);
  const { manifest, files } = stageFiles(3);
  const version = JSON.parse(readFileSync(join(APP, "manifest.json"), "utf8")).version;
  const doc = { ...manifest, version };
  const out = { ...PAGES };
  for (const [path, content] of Object.entries(files)) if (path !== "manifest.json") out[path] = content;
  out["manifest.json"] = JSON.stringify(doc);
  return { manifest: doc, bytes: tarball(out) };
}

// ── the database the CRM lives in, and reading it past the server ───────────────────────────────────────────────────

const driver = (name) => createRequire(join(NEW, "apps", "server", "package.json"))(name);

async function sourceDatabase(engine, work) {
  const name = `crm_upgrade_${randomBytes(4).toString("hex")}`;
  if (engine === "sqlite") {
    const file = join(work, "source.db");
    const Database = driver("better-sqlite3");
    new Database(file).close();
    const rows = async (statement) => {
      const db = new Database(file, { readonly: true });
      try {
        return db.prepare(statement).all();
      } finally {
        db.close();
      }
    };
    return { dsn: `sqlite:${file}`, rows, drop: async () => undefined };
  }
  if (engine === "postgres") {
    const { Client } = driver("pg");
    const base = process.env.TEST_POSTGRES_URL;
    const admin = new Client({ connectionString: base });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    await admin.end();
    const url = new URL(base);
    url.pathname = `/${name}`;
    const rows = async (statement) => {
      const client = new Client({ connectionString: url.toString() });
      await client.connect();
      try {
        return (await client.query(statement)).rows;
      } finally {
        await client.end();
      }
    };
    return {
      dsn: url.toString(),
      rows,
      drop: async () => {
        const again = new Client({ connectionString: base });
        await again.connect();
        await again.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
        await again.end();
      },
    };
  }
  const mysql = driver("mysql2/promise");
  const base = process.env.TEST_MYSQL_URL;
  const admin = await mysql.createConnection(base);
  await admin.query(`CREATE DATABASE \`${name}\``);
  await admin.end();
  const url = new URL(base);
  url.pathname = `/${name}`;
  const rows = async (statement) => {
    const connection = await mysql.createConnection(url.toString());
    try {
      return (await connection.query(statement))[0];
    } finally {
      await connection.end();
    }
  };
  return {
    dsn: url.toString(),
    rows,
    drop: async () => {
      const again = await mysql.createConnection(base);
      await again.query(`DROP DATABASE IF EXISTS \`${name}\``);
      await again.end();
    },
  };
}

/** One value, spelled the same whichever engine answered it. */
function plain(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value.toString("hex");
  if (typeof value === "number" || typeof value === "bigint") return String(Number(value));
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)) return String(Number(value));
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

async function tableNames(engine, db) {
  const listing =
    engine === "sqlite"
      ? "select name as n from sqlite_master where type = 'table' and name like 'crm\\_%' escape '\\'"
      : engine === "postgres"
        ? "select table_name as n from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name like 'crm\\_%'"
        : "select table_name as n from information_schema.tables where table_schema = database() and table_type = 'BASE TABLE' and table_name like 'crm\\_%'";
  return (await db.rows(listing)).map((row) => String(row.n ?? row.N ?? row.TABLE_NAME)).filter((name) => name !== "crm_sample_data").sort();
}

/** Every row of every CRM table, by its key: what "nothing was lost or changed" is held to. */
async function everyRow(engine, db) {
  const out = new Map();
  for (const table of await tableNames(engine, db)) {
    const rows = await db.rows(`select * from ${table}`);
    out.set(table, new Map(rows.map((row) => [row.id === undefined ? JSON.stringify(Object.values(row).map(plain)) : plain(row.id), row])));
  }
  return out;
}
/** The outbox's columns of a message's going out. */
const SENDING = ["status", "error", "sent_at", "skip_reason", "was", "due_at"];
/** What of `was` is not in `now` as it was: a table, a row, a column's value. */
function lostOrChanged(was, now) {
  const out = [];
  for (const [table, rows] of was) {
    const after = now.get(table);
    if (after === undefined) {
      out.push(`${table}: gone`);
      continue;
    }
    if (after.size !== rows.size) out.push(`${table}: ${String(rows.size)} rows, now ${String(after.size)}`);
    for (const [key, row] of rows) {
      const kept = after.get(key);
      if (kept === undefined) {
        out.push(`${table} ${key}: gone`);
        continue;
      }
      for (const [column, value] of Object.entries(row)) {
        // A message still queued may go out (or be skipped) whenever a server is up: that is the outbox at work, not a
        // row changed. What it says and whom it is for are held like every other column.
        if (table === "crm_outbox" && row.status === "queued" && SENDING.includes(column)) continue;
        if (plain(kept[column]) !== plain(value)) out.push(`${table} ${key}.${column}: ${String(plain(value))} → ${String(plain(kept[column]))}`);
      }
    }
  }
  return out.slice(0, 40);
}

// ── a server, and its owner speaking to it ──────────────────────────────────────────────────────────────────────────

async function start(repo, port, work, label) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) if (value !== undefined && !key.startsWith("ADMINIUM_") && key !== "NODE_ENV") env[key] = value;
  Object.assign(env, {
    ADMINIUM_DATA_DIR: join(work, "data"),
    ADMINIUM_SECRET: createHash("sha256").update(`crm-upgrade-${work}`).digest("hex"),
    ADMINIUM_STATIC_ROOT: join(repo, "apps", "dashboard", "dist"),
    ADMINIUM_ADD_ON_DEV_TRUST: "invoices,inventory",
    NODE_ENV: "test",
    ADMINIUM_PUBLIC_API_ORIGINS: "self",
  });
  let out = "";
  const child = spawn(process.execPath, [join(repo, "apps", "server", "dist", "cli", "index.js"), "start", "--port", String(port), "--host", "127.0.0.1"], { cwd: work, env, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (chunk) => (out += chunk.toString()));
  child.stderr.on("data", (chunk) => (out += chunk.toString()));
  const url = `http://127.0.0.1:${String(port)}`;
  for (const deadline = Date.now() + 180_000; ; ) {
    if (child.exitCode !== null) throw new Error(`${label} exited:\n${out.slice(-4000)}`);
    try {
      if ((await fetch(`${url}/api/v1/healthz`)).ok) break;
    } catch {
      /* not yet */
    }
    if (Date.now() > deadline) {
      child.kill("SIGKILL");
      throw new Error(`${label} never answered:\n${out.slice(-4000)}`);
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  log(`${label} serves on ${url}`);
  return {
    url,
    log: () => out,
    stop: () =>
      new Promise((done) => {
        if (child.exitCode !== null) return done();
        child.once("exit", () => done());
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 15_000);
      }),
  };
}

function owner(url) {
  let cookie = "";
  let csrf = "";
  const send = async (method, path, body, query = "") => {
    for (let attempt = 0; ; attempt += 1) {
      const headers = { ...(cookie === "" ? {} : { cookie }), ...(csrf === "" || method === "GET" ? {} : { "x-adminium-csrf": csrf }), origin: url };
      let payload;
      if (body !== undefined) {
        if (Buffer.isBuffer(body)) {
          headers["content-type"] = "application/octet-stream";
          payload = new Uint8Array(body);
        } else {
          headers["content-type"] = "application/json";
          payload = JSON.stringify(body);
        }
      }
      const res = await fetch(`${url}/api/v1${path}${query}`, { method, headers, ...(payload === undefined ? {} : { body: payload }) });
      const set = res.headers.getSetCookie?.() ?? [];
      if (set.length > 0) cookie = set.map((one) => one.split(";")[0]).join("; ");
      if (res.status === 429 && attempt < 6) {
        await new Promise((done) => setTimeout(done, 5_000));
        continue;
      }
      const text = await res.text();
      let json = null;
      try {
        json = text === "" ? null : JSON.parse(text);
      } catch {
        json = text;
      }
      return { status: res.status, json, code: json?.error?.code, details: json?.error?.details ?? {} };
    }
  };
  const ok = async (label, promise, wanted = [200, 201, 202]) => {
    const res = await promise;
    if (!wanted.includes(res.status)) throw new Error(`${label}: ${String(res.status)} ${JSON.stringify(res.json).slice(0, 3000)}`);
    return res.json?.data ?? res.json;
  };
  return {
    send,
    ok,
    get: (path) => send("GET", path),
    post: (path, body) => send("POST", path, body ?? {}),
    patch: (path, body) => send("PATCH", path, body),
    put: (path, body) => send("PUT", path, body),
    upload: (path, bytes) => send("POST", path, bytes, `?expectedSha512=${encodeURIComponent(sha512(bytes))}`),
    signIn: async () => {
      cookie = "";
      csrf = "";
      await ok("sign in", send("POST", "/auth/login", { email: OWNER.email, password: OWNER.password }));
      const boot = await ok("bootstrap", send("GET", "/bootstrap"));
      csrf = boot.csrfToken ?? boot.data?.csrfToken ?? "";
    },
  };
}

// ── the proof, one engine at a time ─────────────────────────────────────────────────────────────────────────────────

async function prove(engine, port) {
  const work = mkdtempSync(join(tmpdir(), `crm-upgrade-${engine}-`));
  const db = await sourceDatabase(engine, work);
  let server = null;
  try {
    // 1. ADMINIUM 0.3.42 WITH THE RELEASED 0.2.4.
    server = await start(OLD, port, work, `Adminium ${versionOf(OLD)} (${engine})`);
    const o = owner(server.url);
    await o.ok("the owner", o.post("/setup/super-admin", OWNER), [200, 201]);
    await o.signIn();
    const connection = await o.ok("the connection", o.post("/connections", { name: "Meridian", engine, dsn: db.dsn }), [201]);
    const connectionId = connection.id ?? connection.connection?.id;
    await o.ok("the currency", o.patch(`/connections/${connectionId}`, { currency: "GBP" }));
    await o.ok("the online catalogue off", o.put("/add-ons/catalog", { enabled: false }));
    const addOns = ["invoices", "inventory"].map((key) => addOnPackage(BEFORE, key));
    for (const addOn of addOns) await o.ok(`upload ${addOn.key}`, o.upload("/add-ons/upload", addOn.bytes));
    const was = released();
    await o.ok("upload the released CRM", o.upload("/apps/upload", was.bytes));
    const modules = { quotes: true, inbox: true, showroom: false, jobs: true, aftercare: true, supply: true, fleet: true };
    await o.ok("install the released CRM", o.post("/apps/install", { key: "crm", version: FROM, connectionId, addOns: addOns.map((one) => ({ key: one.key, version: one.version })), modules }));
    await o.ok("the sample", o.post("/apps/crm/sample-data", {}));
    for (const deadline = Date.now() + 120_000; ; await new Promise((done) => setTimeout(done, 1_000))) {
      if ((await o.ok("the sample's state", o.get("/apps/crm/sample-data")))?.loaded === true) break;
      if (Date.now() > deadline) throw new Error("the sample never finished loading");
    }
    /** The id the data routes name a table by, from the connection's schema as that server reads it now. */
    const tableIds = async (who) => {
      const schema = await who.ok("the schema", who.get(`/connections/${connectionId}/schema`));
      return Object.fromEntries((schema.model ?? schema.data?.model).tables.map((table) => [table.name, table.id]));
    };
    const ids = await tableIds(o);
    const data = async (name, rest = "") => `/data/${connectionId}/${encodeURIComponent(ids[name])}${rest}`;
    const made = async (label, name, values) => Number((await o.ok(label, o.post(await data(name), { values }), [200, 201])).id);
    const one = async (statement) => (await db.rows(statement))[0];

    // 2. WHAT THE OWNER TYPED IN 0.2.4: a deal of a rep's, a quote sent and one accepted, follow-ups on a deal and on none.
    const sampleDeal = await one("select owner_id, company_id, contact_id, stage_id from crm_deals where state = 'open' and contact_id is not null order by id");
    const contact = await one(`select id from crm_contacts where company_id = ${String(sampleDeal.company_id)} and email is not null order by id`);
    const price = (await db.rows("select id, list_rate, active from crm_price_list order by id")).find((row) => plain(row.active) === "1" && row.list_rate !== null);
    const typed = {};
    typed.deal = await made("a deal", "crm_deals", { name: "Typed under 0.3.42", company_id: sampleDeal.company_id, contact_id: contact.id, stage_id: sampleDeal.stage_id, owner_id: sampleDeal.owner_id, typed_amount: 4000 });
    const sentQuote = async (label) => {
      const quote = await made(label, "crm_quotes", { deal_id: typed.deal, sent_to_contact_id: contact.id });
      await made(`${label}'s line`, "crm_quote_lines", { document_id: quote, qty: 3, rate: price.list_rate, price_id: price.id, description: "Typed line" });
      await o.ok(`${label} sent`, o.patch(await data("crm_quotes", `/${String(quote)}`), { values: { status: "sent" } }));
      return quote;
    };
    typed.accepted = await sentQuote("a quote accepted");
    await o.ok("the quote accepted", o.patch(await data("crm_quotes", `/${String(typed.accepted)}`), { values: { status: "accepted" } }));
    typed.sent = await sentQuote("a quote sent");
    const due = new Date(Date.now() + 4 * 86_400_000).toISOString();
    typed.stepOnDeal = await made("a follow-up on the deal", "crm_follow_ups", { deal_id: typed.deal, owner_id: sampleDeal.owner_id, due_at: due, text: "Call back about the quote", kind: "step" });
    typed.stepAlone = await made("a follow-up on none", "crm_follow_ups", { owner_id: sampleDeal.owner_id, due_at: due, text: "Plan the week", kind: "step" });
    assert.deepEqual([(await one(`select status from crm_quotes where id = ${String(typed.sent)}`)).status, (await one(`select status from crm_quotes where id = ${String(typed.accepted)}`)).status], ["sent", "accepted"]);
    // The owner's own switches: two rules that ship off switched on, one that ships on switched off.
    const rules = async () => Object.fromEntries(((await o.ok("the rules", o.get("/automations"))).rules ?? []).filter((rule) => rule.managed?.key === "crm").map((rule) => [rule.managed.templateKey, rule.enabled]));
    const ruleIds = Object.fromEntries(((await o.ok("the rules", o.get("/automations"))).rules ?? []).filter((rule) => rule.managed?.key === "crm").map((rule) => [rule.managed.templateKey, rule.id]));
    for (const [key, enabled] of [["approval-given", true], ["nudge-quiet", true], ["deal-made", false]]) await o.ok(`rule ${key}`, o.patch(`/automations/${ruleIds[key]}`, { enabled }));
    const parts = async () => Object.fromEntries((await o.ok("the parts", o.get("/apps/crm/parts"))).parts.map((part) => [part.id, part.on]));
    const before = { rows: await everyRow(engine, db), rules: await rules(), parts: await parts() };
    assert.deepEqual([before.rules["approval-given"], before.rules["nudge-quiet"], before.rules["deal-made"]], [true, true, false]);
    assert.equal(before.parts.showroom, false);
    log(`${engine}: 0.2.4 installed on ${versionOf(OLD)}, ${String([...before.rows.values()].reduce((sum, rows) => sum + rows.size, 0))} rows in ${String(before.rows.size)} tables`);

    // 3. THAT ADMINIUM STOPPED; ADMINIUM 0.3.91 STARTED ON THE SAME DATA.
    await server.stop();
    server = await start(NEW, port, work, `Adminium ${versionOf(NEW)} (${engine})`);
    const n = owner(server.url);
    await n.signIn();
    const upgraded = { rows: await everyRow(engine, db), rules: Object.fromEntries(((await n.ok("the rules", n.get("/automations"))).rules ?? []).filter((rule) => rule.managed?.key === "crm").map((rule) => [rule.managed.templateKey, rule.enabled])), parts: Object.fromEntries((await n.ok("the parts", n.get("/apps/crm/parts"))).parts.map((part) => [part.id, part.on])) };
    assert.deepEqual(lostOrChanged(before.rows, upgraded.rows), [], "every row kept through Adminium's upgrade");
    assert.deepEqual(upgraded.rules, before.rules, "every rule's switch kept through Adminium's upgrade");
    assert.deepEqual(upgraded.parts, before.parts, "every part's switch kept through Adminium's upgrade");
    log(`${engine}: Adminium upgraded; every row, rule and part kept`);

    // 4. THIS BUILD, AND THE UPDATE.
    const now = await thisBuild();
    await n.ok("upload this build", n.upload("/apps/upload", now.bytes));
    const allowed = { publicAccess: true };
    const reasons = [];
    let asked = {};
    let updated = null;
    for (let round = 0; round < 5 && updated === null; round += 1) {
      const res = await n.post("/apps/crm/update", allowed);
      if (res.status === 200) {
        updated = res.json;
        break;
      }
      assert.equal(res.status, 422, JSON.stringify(res.json).slice(0, 2000));
      const reason = res.details.roleTables !== undefined ? "roleTables" : (res.details.reason ?? res.code);
      reasons.push(reason);
      assert.deepEqual(lostOrChanged(before.rows, await everyRow(engine, db)), [], `refused (${reason}) before anything moved`);
      if (reason === "PUBLIC_WIDER") allowed.publicWider = true;
      else if (reason === "ROLE_GRANTS_ADDED") {
        asked = res.details;
        allowed.roleGrants = true;
      } else if (reason === "roleTables") allowed.roleTables = true;
      else throw new Error(`the update asked something this proof does not know: ${JSON.stringify(res.json).slice(0, 2000)}`);
    }
    assert.ok(updated !== null, "the update went once allowed");
    assert.deepEqual([...reasons].sort(), ["PUBLIC_WIDER", "ROLE_GRANTS_ADDED", "roleTables"]);
    assert.deepEqual((asked.legalGrants ?? []).map((grant) => grant.role), ["crm-admin"]);
    assert.deepEqual((asked.refundGrants ?? []).map((grant) => grant.role).sort(), ["crm-admin", "crm-sales-manager"]);
    log(`${engine}: the update to ${now.manifest.version} asked ${reasons.join(", ")} and went`);

    // 5. AFTER IT.
    const after = await everyRow(engine, db);
    assert.deepEqual(lostOrChanged(before.rows, after), [], "every row kept through the update");
    assert.deepEqual([...after.keys()].filter((table) => !before.rows.has(table)).sort(), now.manifest.requiredSchema.tables.map((table) => `crm_${table.ref}`).filter((table) => !before.rows.has(table)).sort());
    assert.equal(after.get("crm_withdrawals")?.size, 0, "the cancellations arrive empty");
    const settings = await one("select sells_eu, eu_on from crm_settings");
    assert.deepEqual([plain(settings.sells_eu), settings.eu_on ?? null], ["0", null], "the consumer parts are off and not shown");
    const rulesAfter = Object.fromEntries(((await n.ok("the rules", n.get("/automations"))).rules ?? []).filter((rule) => rule.managed?.key === "crm").map((rule) => [rule.managed.templateKey, rule.enabled]));
    for (const [key, on] of Object.entries(before.rules)) if (key in rulesAfter) assert.equal(rulesAfter[key], on, `rule ${key} keeps its switch`);
    const partsAfter = Object.fromEntries((await n.ok("the parts", n.get("/apps/crm/parts"))).parts.map((part) => [part.id, part.on]));
    for (const [part, on] of Object.entries(before.parts)) assert.equal(partsAfter[part], on, `part ${part} keeps its switch`);
    // A new version of the quote sent before both upgrades: sent, it withdraws the one it replaces.
    const fresh = await tableIds(n);
    const quotesId = fresh["crm_quotes"];
    const linesId = fresh["crm_quote_lines"];
    const v2 = Number((await n.ok("a new version", n.post(`/data/${connectionId}/${encodeURIComponent(quotesId)}`, { values: { deal_id: typed.deal, sent_to_contact_id: contact.id, version: 2, replaces_id: typed.sent } }), [200, 201])).id);
    await n.ok("its line", n.post(`/data/${connectionId}/${encodeURIComponent(linesId)}`, { values: { document_id: v2, qty: 5, rate: price.list_rate, price_id: price.id, description: "Second version" } }), [200, 201]);
    await n.ok("the new version sent", n.patch(`/data/${connectionId}/${encodeURIComponent(quotesId)}/${String(v2)}`, { values: { status: "sent" } }));
    assert.equal((await one(`select status from crm_quotes where id = ${String(typed.sent)}`)).status, "withdrawn", "the version it replaces is withdrawn");
    assert.equal((await one(`select status from crm_quotes where id = ${String(typed.accepted)}`)).status, "accepted", "the accepted quote stays accepted");
    log(`${engine}: every row kept, the cancellations empty, the consumer parts off, every switch kept, a new version sent: PASS`);
  } catch (error) {
    if (server !== null) console.error(`[crm-upgrade] ${engine}: the server's last words:\n${server.log().slice(-3000)}`);
    throw error;
  } finally {
    await server?.stop();
    await db.drop().catch(() => undefined);
    rmSync(work, { recursive: true, force: true });
  }
}

const engines = [["sqlite", true], ["postgres", (process.env.TEST_POSTGRES_URL ?? "") !== ""], ["mysql", (process.env.TEST_MYSQL_URL ?? "") !== ""]];
let failed = 0;
for (const [at, [engine, reachable]] of engines.entries()) {
  if (!reachable) {
    log(`${engine}: its URL is not set, so it is NOT run`);
    continue;
  }
  try {
    await prove(engine, PORT + at);
  } catch (error) {
    failed += 1;
    console.error(`[crm-upgrade] ${engine}: FAIL\n${error?.stack ?? error}`);
  }
}
log(failed === 0 ? "PASS on every engine run" : `${String(failed)} engine(s) FAILED`);
process.exit(failed === 0 ? 0 : 1);

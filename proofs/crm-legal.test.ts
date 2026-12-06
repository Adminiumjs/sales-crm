/**
 * THE LEGAL TEXTS, THE CONSUMER SWITCH AND "CANCEL A CONTRACT", against the whole server, on SQLite, Postgres and
 * MySQL, with the app installed through its routes, Invoices beside it and its sample in.
 *
 *  - a fresh install sells to no consumer in the EU (`sells_eu` off, `eu_on` empty); the customer side's own key reads
 *    of Settings only the look of the page and whether the consumer parts show, on every surface, a closed one too;
 *  - Adminium keeps the install's legal texts: the CRM admin publishes them (versions 1 then 2), the public read answers
 *    the newest, and the quote link's accept keeps on the quote the version number its page showed; staff's quote holds
 *    none, no role of the app writes it, and an answered quote takes no other; a new version of a sent quote, which
 *    withdraws the one it replaces, is sent and accepted;
 *  - "Cancel a contract": a stranger's declaration through the default key, with the human check solved, is stored as
 *    typed, answers its number (`WD-1001`) and queues its receipt to the address typed; the CRM admin and the sales
 *    manager change only what the office notes of it, a rep reads none of it;
 *  - the "quote accepted" e-mail carries the terms as published when it goes, and the withdrawal information, the model
 *    withdrawal form and the legal guarantee only while the consumer parts show.
 *
 * To run: `npm run proofs -- legal` (copied into the engine's `apps/server/test/`, run, removed).
 */
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import BetterSqlite3 from 'better-sqlite3';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { parseDatabaseModel } from '@adminium/engine';
import { AdapterRegistry, type AdapterProvider } from '@adminium/engine/adapter';
import { createFirstSuperAdmin, createSqliteMetaDb, firstRun, manifestsRepo, publicKeysRepo, settingsRepo, snapshotsRepo, usersRepo, type MetaDb } from '@adminium/meta';

import { sha512Integrity } from '../src/add-ons/store.js';
import type { AdminiumServer } from '../src/app.js';
import { composeServer } from '../src/compose.js';
import { decryptSecret, encryptSecret } from '../src/config/secrets.js';
import { runIntrospection } from '../src/connections/introspect.js';
import { dsnCryptoFromSecret } from '../src/connections/crypto.js';
import { ConnectionManager } from '../src/connections/manager.js';
import { registerAdapters } from '../src/connections/register-adapters.js';
import { emailSecretKey } from '../src/email/config.js';
import { emailEnvelopeKey } from '../src/email/send.js';
import { createApplyService } from '../src/llm/apply-service.js';
import { createRunService } from '../src/llm/run-service.js';
import { solveProof } from '../src/public-api/proof.js';
import { openPublishableKey } from '../src/public-api/keys.js';
import { packageTarball } from './app-bundle-helpers.js';
import { adminPasswordHash, ADMIN_PASSWORD, sessionCookie } from './auth-helpers.js';
import { makeEnv, TEST_SECRET } from './helpers.js';

// The server says the version it was built at; the app's floor is the release that keeps an install's legal texts.
vi.mock('../src/version.js', () => ({ APP_VERSION: '0.3.91' }));

type Dialect = 'sqlite' | 'postgres' | 'mysql';
type Row = Record<string, unknown>;
const POSTGRES_URL = process.env.TEST_POSTGRES_URL || undefined;
const MYSQL_URL = process.env.TEST_MYSQL_URL || undefined;
const ORIGIN = 'https://quotes.example.com';
/** A customer surface the owner switched off: only what the app keeps open everywhere answers there. */
const SHUT = 'shut.example';
const LEGS: [Dialect, boolean][] = [
  ['sqlite', true],
  ['postgres', POSTGRES_URL !== undefined],
  ['mysql', MYSQL_URL !== undefined],
];

const APP = process.env.CRM_APP ?? `${process.env.HOME}/Work/lanes/p84-p25-crm`;
const SEEDS = process.env.CRM_SEEDS ?? `${APP}/whole/seeds`;
type Doc = Record<string, unknown> & { version: string; sampleData: { people: { key: string; name: string; email: string; role: string }[] } };
const whole = (): Doc => JSON.parse(readFileSync(`${APP}/whole/manifest.json`, 'utf8')) as Doc;

/** What the customer side's own key reads of Settings: the look, and whether the consumer parts show. */
const LOOK = ['accent', 'accent_dark', 'eu_on', 'logo', 'look', 'tagline'];
/** The texts of each version the CRM admin publishes. */
const TERMS = { 1: 'Meridian terms, version one.', 2: 'Meridian terms, version two.', 3: 'Meridian terms, version three.' } as const;
const WITHDRAWAL_INFO = 'You may withdraw from this contract within fourteen days without giving any reason.';
/** Adminium mails no `.example` address, as the sample's are: the customer of the mails below has a real-looking one. */
const RUTH = 'ruth.adeyemi@brightloom-foods.co.uk';
const JO = 'jo.becker@harbourline-dental.co.uk';

async function sourceDatabase(dialect: Dialect, dataDir: string): Promise<{ dsn: string; drop: () => Promise<void> }> {
  const name = `crm_legal_${randomBytes(4).toString('hex')}`;
  if (dialect === 'sqlite') {
    const file = join(dataDir, 'source.db');
    new BetterSqlite3(file).close();
    return { dsn: `sqlite:${file}`, drop: async () => undefined };
  }
  if (dialect === 'postgres') {
    const { Client } = await import('pg');
    const admin = new Client({ connectionString: POSTGRES_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    await admin.end();
    const url = new URL(POSTGRES_URL as string);
    url.pathname = `/${name}`;
    return {
      dsn: url.toString(),
      drop: async () => {
        const again = new Client({ connectionString: POSTGRES_URL });
        await again.connect();
        await again.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
        await again.end();
      },
    };
  }
  const mysql = await import('mysql2/promise');
  const admin = await mysql.createConnection(MYSQL_URL as string);
  await admin.query(`CREATE DATABASE \`${name}\``);
  await admin.end();
  const url = new URL(MYSQL_URL as string);
  url.pathname = `/${name}`;
  return {
    dsn: url.toString(),
    drop: async () => {
      const again = await mysql.createConnection(MYSQL_URL as string);
      await again.query(`DROP DATABASE IF EXISTS \`${name}\``);
      await again.end();
    },
  };
}

async function invoices(meta: MetaDb): Promise<void> {
  const document = JSON.parse(readFileSync(new URL('./fixtures/invoices-add-on.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  document['version'] = '1.1.0';
  const addOn = document['addOn'] as { attaches?: { app: string }[] };
  addOn.attaches = [...(addOn.attaches ?? []).filter((one) => one.app !== 'crm'), { app: 'crm' }];
  await manifestsRepo(meta, { encrypt: (v) => v, decrypt: (v) => v }).install({ manifestKey: 'invoices', version: '1.1.0', kind: 'add-on', source: 'file', document: document as never });
}

type Reply = Awaited<ReturnType<AdminiumServer['inject']>>;
interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
  templateKey: string;
}
interface Stack {
  app: AdminiumServer;
  meta: MetaDb;
  connectionId: string;
  installId: string;
  t: (ref: string) => string;
  rows: (statement: string) => Promise<Row[]>;
  id: Record<string, string>;
  cookie: Record<string, string>;
  owner: string;
  /** The app's browser keys as the install made them, by name: `quote` (the quote link) and `customer` (the default). */
  token: Record<string, string>;
  jobs: () => Promise<void>;
  /** Every outbox row that waits, sent now; then each queued mail since the last call (nothing is delivered). */
  mails: () => Promise<Mail[]>;
  close: () => Promise<void>;
}

let signIns = 0;
async function signIn(app: AdminiumServer, email: string): Promise<string> {
  signIns += 1;
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: `10.13.${String(Math.floor(signIns / 250))}.${String(signIns % 250)}`, payload: { email, password: ADMIN_PASSWORD } });
  expect(res.statusCode, res.body).toBe(200);
  return sessionCookie(res.headers['set-cookie']);
}

/** A package as the server takes it: the manifest, the two sides, and the sample with each picture's bytes stood in for. */
function tarballOf(document: Doc, sample: string): Uint8Array {
  const packed = JSON.parse(sample) as { assets?: Record<string, { file: string; sha256: string }> };
  for (const asset of Object.values(packed.assets ?? {})) asset.sha256 = createHash('sha256').update('png').digest('hex');
  return packageTarball({
    'manifest.json': JSON.stringify(document),
    'staff/index.html': '<!doctype html><html><body></body></html>',
    'customer/index.html': '<!doctype html><html><body data-side="customer"></body></html>',
    'seeds/meridian.json': JSON.stringify(packed),
  });
}

async function stack(dialect: Dialect, document: Doc, sample: string): Promise<Stack> {
  const dataDir = await mkdtemp(join(tmpdir(), 'crm-legal-'));
  const meta = createSqliteMetaDb({ database: new BetterSqlite3(':memory:') });
  await firstRun(meta);
  const hash = await adminPasswordHash();
  await createFirstSuperAdmin(meta, { email: 'owner@crm.test', name: 'Owner', passwordHash: hash });
  // Outgoing mail set up (never delivered), so a mail is queued and can be read.
  await settingsRepo(meta).set(
    'email.smtp',
    { host: '127.0.0.1', port: 9, user: 'postmaster', passEncrypted: encryptSecret('not-a-real-password', emailSecretKey(TEST_SECRET)), from: 'Meridian <no-reply@meridian.test>', secure: false },
    { updatedBy: null },
  );
  const registry = new AdapterRegistry<AdapterProvider>();
  await registerAdapters(registry);
  const manager = new ConnectionManager({ meta, crypto: dsnCryptoFromSecret(TEST_SECRET), registry, metaDsn: null, blockLoopback: false });
  const source = await sourceDatabase(dialect, dataDir);
  const connection = await manager.connections.create({ name: 'Meridian', engine: dialect, introspectDsn: source.dsn, dataDsn: source.dsn });
  await meta.db.updateTable('adminium_connections').set({ currency: 'GBP' } as never).where('id', '=', connection.id).execute();
  await runIntrospection({ manager, meta, connectionId: connection.id });
  const runService = createRunService({ meta });
  const composed = await composeServer({
    env: makeEnv({ HOST: '127.0.0.1', ADMINIUM_DATA_DIR: dataDir, ADMINIUM_PUBLIC_API_ORIGINS: ORIGIN, ADMINIUM_SECRET: TEST_SECRET }),
    metaStore: { meta, url: 'sqlite::memory:', engine: 'sqlite', source: 'embedded', close: async () => Promise.resolve() },
    manager,
    runService,
    applyService: createApplyService({ meta, runService }),
    allowed: null,
    logger: false,
    telemetry: false,
  });
  const app = composed.app;
  await app.ready();
  await composed.jobs.worker.stop();
  composed.jobs.scheduler.stop();
  const owner = await signIn(app, 'owner@crm.test');
  await invoices(meta);

  const tarball = tarballOf(document, sample);
  const staged = await app.inject({ method: 'POST', url: `/api/v1/apps/upload?expectedSha512=${encodeURIComponent(sha512Integrity(tarball))}`, headers: { cookie: owner, 'content-type': 'application/octet-stream' }, payload: Buffer.from(tarball) });
  expect(staged.statusCode, staged.body).toBe(200);
  const installed = await app.inject({ method: 'POST', url: '/api/v1/apps/install', headers: { cookie: owner }, payload: { key: 'crm', version: document.version, connectionId: connection.id, addOns: [{ key: 'invoices', version: '1.1.0' }], modules: { quotes: true, inbox: true, showroom: true, jobs: true, aftercare: true, supply: true, fleet: true } } });
  expect(installed.statusCode, installed.body).toBe(200);
  await settingsRepo(meta).set('publicApi.enabled', true);
  // A second customer surface, switched off by the owner, on a host of its own.
  await settingsRepo(meta).set('surfaces.apps', { crm: { customerSurfaces: [{ id: 'shut', name: 'Shut', off: true }] } });
  await settingsRepo(meta).set('surfaces.domains', { [SHUT]: { appKey: 'crm', side: 'customer', surface: 'shut' } });
  const keyIds = ((installed.json() as { publicAccess?: { keys?: Record<string, string> } }).publicAccess?.keys ?? {}) as Record<string, string>;
  const token: Record<string, string> = {};
  for (const [name, keyId] of Object.entries(keyIds)) token[name] = openPublishableKey(dsnCryptoFromSecret(TEST_SECRET), (await publicKeysRepo(meta).findById(keyId))!.tokenEncrypted!);
  const loaded = await app.inject({ method: 'POST', url: '/api/v1/apps/crm/sample-data', headers: { cookie: owner }, payload: {} });
  expect(loaded.statusCode, loaded.body).toBe(200);
  while ((await composed.jobs.worker.runOnce()) > 0);
  const installRow = (await meta.db.selectFrom('adminium_manifests').select(['id']).where('manifestKey', '=', 'crm').executeTakeFirst()) as { id: string };

  // The sample's people become ordinary staff with a password, each under an address the test knows.
  const samplePeople = await usersRepo(meta).list({ status: 'sample', limit: 50 });
  const id: Record<string, string> = {};
  const cookie: Record<string, string> = {};
  for (const person of document.sampleData.people) {
    const user = samplePeople.find((one) => one.name === person.name)!;
    expect(user, person.name).toBeDefined();
    await meta.db.updateTable('adminium_users').set({ status: 'active', passwordHash: hash, email: `${person.key}@crm.test` }).where('id', '=', user.id).execute();
    id[person.key] = user.id;
  }
  // Dana a rep, Ivy the sales manager, Tessa the CRM admin.
  for (const key of ['dana', 'ivy', 'tessa']) cookie[key] = await signIn(app, `${key}@crm.test`);

  const model = parseDatabaseModel((await snapshotsRepo(meta).latest(connection.id))!.schema);
  const handle = await manager.data(connection.id);
  const rows = async (statement: string) => (await sql.raw<Row>(statement).execute(handle.db)).rows;
  const seen = new Set<string>();
  const shelve = async (): Promise<void> => {
    await meta.db.updateTable('adminium_jobs').set({ status: 'cancelled' } as never).where('kind', '=', 'email.send').where('status', '=', 'pending').execute();
  };
  const jobs = async (): Promise<void> => {
    for (let round = 0; round < 20; round += 1) {
      await shelve();
      await meta.db.updateTable('adminium_jobs').set({ runAt: 0 } as never).where('status', '=', 'pending' as never).execute();
      if ((await composed.jobs.worker.runOnce()) === 0) break;
    }
    await shelve();
  };
  return {
    app,
    meta,
    connectionId: connection.id,
    installId: installRow.id,
    t: (ref) => model.tables.find((table) => table.name === `crm_${ref}`)!.id,
    rows,
    id,
    cookie,
    owner,
    token,
    jobs,
    mails: async () => {
      await jobs();
      await rows(`update crm_outbox set due_at = '${dialect === 'mysql' ? '2000-01-01 00:00:00' : '2000-01-01T00:00:00.000Z'}' where status = 'queued'`);
      await app.outboxSender.sendApp('crm', Date.now());
      await jobs();
      const queued = await meta.db.selectFrom('adminium_jobs').select(['id', 'payload', 'createdAt']).where('kind', '=', 'email.send').orderBy('createdAt', 'asc').execute();
      const out: Mail[] = [];
      for (const row of queued) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        const payload = (typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload) as { envelope: string; templateKey: string };
        const envelope = JSON.parse(decryptSecret(payload.envelope, emailEnvelopeKey(TEST_SECRET))) as Omit<Mail, 'templateKey'>;
        out.push({ ...envelope, templateKey: payload.templateKey });
      }
      return out;
    },
    close: async () => {
      await app.close();
      await manager.disposeAll().catch(() => undefined);
      await source.drop();
      await meta.db.destroy();
      await rm(dataDir, { recursive: true, force: true });
    },
  };
}

const said = (res: Reply): string => {
  if (res.statusCode < 300) return 'ok';
  let code = '';
  try {
    code = (res.json() as { error?: { code?: string } }).error?.code ?? '';
  } catch {
    code = '';
  }
  return `${String(res.statusCode)} ${code}`.trim();
};
/** A boolean as every engine hands it back. */
const flag = (value: unknown): boolean | null => (value === null || value === undefined ? null : value === true || value === 1 || value === '1' || value === 't');
const listOf = (res: Reply): Row[] => {
  const body = res.json() as { data?: Row[] } | Row[];
  return Array.isArray(body) ? body : (body.data ?? []);
};

for (const [dialect, reachable] of LEGS) {
  describe.skipIf(!reachable)(`the legal texts, the consumer switch and "Cancel a contract", on ${dialect}`, () => {
    let s: Stack;
    let refs: { quotes: string; settings: string; withdrawals: string };
    let item = 0;
    let deal = 0;
    let contact = 0;
    let settingsId = 0;
    let visitors = 0;
    /** The quotes the customer answers below, by what they show. */
    const q: Record<string, { id: number; code: string }> = {};
    const url = (ref: string, rest = '') => `/api/v1/data/${s.connectionId}/${s.t(ref)}${rest}`;
    const who = (person: string) => (person === 'owner' ? s.owner : s.cookie[person]!);
    const get = (person: string, ref: string, rest = '') => s.app.inject({ method: 'GET', url: url(ref, rest), headers: { cookie: who(person) } });
    const post = (person: string, ref: string, values: Row) => s.app.inject({ method: 'POST', url: url(ref), headers: { cookie: who(person) }, payload: { values } });
    const patch = (person: string, ref: string, key: unknown, values: Row) => s.app.inject({ method: 'PATCH', url: url(ref, `/${String(key)}`), headers: { cookie: who(person) }, payload: { values } });
    const staff = (person: string, method: 'GET' | 'PUT' | 'POST', path: string, payload?: Row) =>
      s.app.inject({ method, url: `/api/v1${path}`, headers: { cookie: who(person) }, ...(payload === undefined ? {} : { payload }) });
    const made = (res: Reply): number => {
      expect(res.statusCode, res.body).toBeLessThan(300);
      return Number((res.json() as { data: { id: unknown } }).data.id);
    };
    const one = async (statement: string): Promise<Row> => (await s.rows(statement))[0]!;
    const quoteRow = (id: number) => one(`SELECT * FROM crm_quotes WHERE id = ${String(id)}`);
    const visitor = () => {
      visitors += 1;
      return `10.88.${String(Math.floor(visitors / 250))}.${String(visitors % 250)}`;
    };
    /** A request through one of the app's keys, from a visitor of its own, on the bare address or on a surface's host. */
    const pub = (key: 'quote' | 'customer', method: 'GET' | 'POST' | 'PATCH', path: string, opts: { session?: string; payload?: Row; host?: string; proof?: string; from?: string } = {}) =>
      s.app.inject({
        method,
        url: `/api/v1/public${path}`,
        remoteAddress: opts.from ?? visitor(),
        headers: {
          authorization: `Bearer ${s.token[key]!}`,
          origin: ORIGIN,
          ...(opts.session === undefined ? {} : { 'x-adminium-public-session': opts.session }),
          ...(opts.host === undefined ? {} : { host: opts.host }),
          ...(opts.proof === undefined ? {} : { 'x-adminium-proof': opts.proof }),
        },
        ...(opts.payload === undefined ? {} : { payload: opts.payload }),
      });
    const open = async (code: string): Promise<string> => {
      const res = await pub('quote', 'POST', '/claim/token', { payload: { token: code } });
      expect(res.statusCode, res.body).toBe(200);
      return (res.json() as { data: { session: string } }).data.session;
    };
    /** A quote of Dana's, one line at list price, sent to `to`. */
    const sentQuote = async (to = contact): Promise<{ id: number; code: string }> => {
      const id = made(await post('dana', 'quotes', { deal_id: deal, sent_to_contact_id: to }));
      made(await post('dana', 'quote_lines', { document_id: id, qty: 4, rate: 100, price_id: item }));
      expect(said(await patch('dana', 'quotes', id, { status: 'sent' }))).toBe('ok');
      return { id, code: String((await quoteRow(id))['share_code']) };
    };
    /** The customer's answer through the quote link, naming the legal texts version the page showed. */
    const accept = async (quote: { id: number; code: string }, version: unknown): Promise<Reply> =>
      pub('quote', 'PATCH', `/records/${refs.quotes}/${String(quote.id)}`, { session: await open(quote.code), payload: { values: { status: 'accepted', accepted_name: 'Ruth Adeyemi', legal_version: version } } });
    /** The CRM admin writes the texts and publishes them as the next version: its number. */
    const publish = async (texts: Partial<Record<'terms' | 'withdrawal_info' | 'privacy' | 'legal_notice', string>>): Promise<number> => {
      for (const [kind, body] of Object.entries(texts)) {
        const saved = await staff('tessa', 'PUT', `/legal/apps/crm/drafts/${kind}`, { body });
        expect(saved.statusCode, `${kind}: ${saved.body}`).toBe(200);
      }
      const res = await staff('tessa', 'POST', '/legal/apps/crm/publish', {});
      expect(res.statusCode, res.body).toBe(200);
      return (res.json() as { data: { number: number } }).data.number;
    };
    const settingsRead = async (host?: string): Promise<Reply> => pub('customer', 'GET', `/records/${refs.settings}`, host === undefined ? {} : { host });
    /** The human check of a write, asked and solved by the visitor at `from`. */
    const proofFor = async (from: string, host?: string): Promise<string> => {
      const res = await pub('customer', 'GET', '/challenge?purpose=write', { from, ...(host === undefined ? {} : { host }) });
      expect(res.statusCode, res.body).toBe(200);
      const challenge = (res.json() as { data: { id: string; salt: string; difficulty: number } }).data;
      return `${challenge.id}.${solveProof(challenge.salt, challenge.difficulty)}`;
    };
    const declare = async (values: Row, host?: string): Promise<Reply> => {
      const from = visitor();
      return pub('customer', 'POST', `/records/${refs.withdrawals}`, { from, proof: await proofFor(from, host), payload: { values }, ...(host === undefined ? {} : { host }) });
    };

    beforeAll(async () => {
      s = await stack(dialect, whole(), readFileSync(`${SEEDS}/meridian.json`, 'utf8'));
      expect(Object.keys(s.token).sort(), 'the install made the quote link and the default key').toEqual(expect.arrayContaining(['customer', 'quote']));
      const refsOf = async (key: 'quote' | 'customer', host?: string): Promise<string[]> => {
        const config = await pub(key, 'GET', '/config', host === undefined ? {} : { host });
        expect(config.statusCode, config.body).toBe(200);
        return Object.keys((config.json() as { data: { refs: Row } }).data.refs);
      };
      const quoteRefs = await refsOf('quote');
      const customerRefs = await refsOf('customer');
      refs = {
        quotes: quoteRefs.find((one) => one === 'crm_quotes' || one.startsWith('crm_quotes_'))!,
        settings: customerRefs.find((one) => one === 'crm_settings' || one.startsWith('crm_settings_'))!,
        withdrawals: customerRefs.find((one) => one === 'crm_withdrawals' || one.startsWith('crm_withdrawals_'))!,
      };
      // The default key holds the two entries open on every surface, and nothing else.
      expect(customerRefs.sort()).toEqual([refs.settings, refs.withdrawals].sort());
      expect((await refsOf('customer', SHUT)).sort()).toEqual([refs.settings, refs.withdrawals].sort());
      item = made(await post('ivy', 'price_list', { name: 'Stacking chair', list_rate: 100 }));
      deal = Number((await one(`SELECT id FROM crm_deals WHERE owner_id = '${s.id['dana']!}' AND state = 'open' ORDER BY id`))['id']);
      const company = Number((await one(`SELECT company_id FROM crm_deals WHERE id = ${String(deal)}`))['company_id']);
      contact = made(await post('dana', 'contacts', { company_id: company, name: 'Ruth Adeyemi', email: RUTH }));
      settingsId = Number((await one('SELECT id FROM crm_settings'))['id']);
    }, 600_000);
    afterAll(async () => {
      await s?.close();
    });

    it('sells to no consumer in the EU on a fresh install: the switch off, the consumer parts not shown, to the default key either', async () => {
      const settings = await one('SELECT sells_eu, eu_on FROM crm_settings');
      expect([flag(settings['sells_eu']), settings['eu_on'] ?? null]).toEqual([false, null]);
      expect(listOf(await settingsRead())[0]?.['eu_on'] ?? null).toBeNull();
    });

    it('lets the default key read only the look of the page and the switch, on every surface, a closed one too; the switch is the CRM admin\'s', async () => {
      for (const host of [undefined, SHUT]) {
        const res = await settingsRead(host);
        expect(res.statusCode, `${String(host)}: ${res.body}`).toBe(200);
        const rows = listOf(res);
        expect(rows).toHaveLength(1);
        expect(Object.keys(rows[0]!).sort(), String(host)).toEqual(LOOK);
      }
      // The surface is closed: its page is told so, and still served, so it can say "closed" beside what stays open.
      const surface = await s.app.inject({ method: 'GET', url: '/surface-config.json', headers: { host: SHUT } });
      expect(surface.statusCode, surface.body).toBe(200);
      expect((surface.json() as { surface?: { id: string; open: boolean } }).surface).toMatchObject({ id: 'shut', open: false });
      // On, the consumer parts show; a rep may not say so.
      expect(said(await patch('dana', 'settings', settingsId, { sells_eu: true }))).toMatch(/^403/);
      expect(said(await patch('tessa', 'settings', settingsId, { sells_eu: true, tagline: 'Workplaces that work' }))).toBe('ok');
      const on = listOf(await settingsRead(SHUT))[0]!;
      expect([Number(on['eu_on']), on['tagline']]).toEqual([1, 'Workplaces that work']);
      // Off again, they do not.
      expect(said(await patch('tessa', 'settings', settingsId, { sells_eu: false }))).toBe('ok');
      expect((await one('SELECT eu_on FROM crm_settings'))['eu_on'] ?? null).toBeNull();
      expect(listOf(await settingsRead(SHUT))[0]!['eu_on'] ?? null).toBeNull();
    });

    it('keeps on the quote the version of the texts its customer\'s page showed, written by the accept alone; staff\'s quote holds none', async () => {
      expect(await publish({ terms: TERMS[1], withdrawal_info: WITHDRAWAL_INFO, privacy: 'Meridian privacy notice.', legal_notice: 'Meridian Workplace Ltd, Leeds.' })).toBe(1);
      // Made by staff: no version (staff never accept for a customer).
      q['early'] = await sentQuote();
      expect((await quoteRow(q['early'].id))['legal_version'] ?? null).toBeNull();
      expect(await publish({ terms: TERMS[2] })).toBe(2);
      // The public read of the texts answers the newest version: what the quote page shows, and names on the accept.
      const texts = await pub('quote', 'GET', '/legal');
      expect(texts.statusCode, texts.body).toBe(200);
      const read = (texts.json() as { data: { version: number; texts: Record<string, { body: string }> } }).data;
      expect([read.version, read.texts['terms']?.body]).toEqual([2, TERMS[2]]);

      // A number that is no version: refused, the quote still sent, with none.
      expect(said(await accept(q['early'], 0))).toMatch(/^4\d\d/);
      const still = await quoteRow(q['early'].id);
      expect([still['status'], still['legal_version'] ?? null]).toEqual(['sent', null]);
      // The number the page showed: kept with the answer.
      const taken = await accept(q['early'], 2);
      expect(taken.statusCode, taken.body).toBe(200);
      const accepted = await quoteRow(q['early'].id);
      expect([accepted['status'], Number(accepted['legal_version'])]).toEqual(['accepted', 2]);
      // Answered, the quote takes no other version from its link.
      const again = await pub('quote', 'PATCH', `/records/${refs.quotes}/${String(q['early'].id)}`, { session: await open(q['early'].code), payload: { values: { legal_version: 1 } } });
      expect(again.statusCode, again.body).toBeGreaterThanOrEqual(400);
      expect(Number((await quoteRow(q['early'].id))['legal_version'])).toBe(2);
    });

    it('lets no role of the app write the version a quote holds, before or after the answer', async () => {
      const draft = made(await post('dana', 'quotes', { deal_id: deal, sent_to_contact_id: contact }));
      for (const person of ['dana', 'ivy', 'tessa']) {
        expect(said(await patch(person, 'quotes', draft, { legal_version: 1 })), `${person}, a draft`).toMatch(/^403/);
        expect(said(await patch(person, 'quotes', q['early']!.id, { legal_version: 1 })), `${person}, an accepted quote`).toMatch(/^40[34]/);
      }
      expect((await quoteRow(draft))['legal_version'] ?? null).toBeNull();
      expect(Number((await quoteRow(q['early']!.id))['legal_version'])).toBe(2);
    });

    it('sends a new version of a sent quote, which withdraws the one it replaces, and its customer accepts it naming the texts\' version', async () => {
      const v1 = await sentQuote();
      const v2 = made(await post('dana', 'quotes', { deal_id: deal, sent_to_contact_id: contact, version: 2, replaces_id: v1.id }));
      made(await post('dana', 'quote_lines', { document_id: v2, qty: 6, rate: 100, price_id: item }));
      const sent = await patch('dana', 'quotes', v2, { status: 'sent' });
      expect(said(sent), sent.body).toBe('ok');
      expect((await quoteRow(v1.id))['status']).toBe('withdrawn');
      expect(said(await accept({ id: v2, code: String((await quoteRow(v2))['share_code']) }, 2))).toBe('ok');
      expect([(await quoteRow(v2))['status'], Number((await quoteRow(v2))['legal_version'])]).toEqual(['accepted', 2]);
    });

    it('takes a cancellation through the default key with the human check: stored as typed, its number answered, its receipt queued to the address typed', async () => {
      const typed = { name: 'Jo Becker', order_ref: 'Q-1001 (chairs)', scope: 'some', which: 'The four stacking chairs', email: JO, language: 'en-US' };
      // No check solved: refused.
      expect(said(await pub('customer', 'POST', `/records/${refs.withdrawals}`, { payload: { values: typed } }))).toMatch(/^4\d\d PUBLIC_PROOF/);
      const sent = await declare(typed);
      expect(sent.statusCode, sent.body).toBe(201);
      const answered = (sent.json() as { data: Row }).data;
      expect(answered['number']).toBe('WD-1001');
      const row = await one(`SELECT * FROM crm_withdrawals WHERE number = 'WD-1001'`);
      expect({ name: row['name'], order_ref: row['order_ref'], scope: row['scope'], which: row['which'], email: row['email'], language: row['language'] }).toEqual(typed);
      expect(row['received_at']).not.toBeNull();
      expect([flag(row['checked']), row['order_id'] ?? null, row['staff_note'] ?? null]).toEqual([false, null, null]);
      // The receipt, to the address typed, sent with its number.
      await s.mails();
      const to = dialect === 'mysql' ? '`to`' : '"to"';
      const receipt = await s.rows(`SELECT kind, ${to} AS addr, status FROM crm_outbox WHERE withdrawal_id = ${String(row['id'])}`);
      expect(receipt.map((one) => [one['kind'], one['addr'], one['status']])).toEqual([['withdrawal-receipt', JO, 'sent']]);
      // Open on a closed surface too: a customer can always cancel.
      const elsewhere = await declare({ ...typed, name: 'Jo Becker', email: 'jo.becker+2@harbourline-dental.co.uk' }, SHUT);
      expect(elsewhere.statusCode, elsewhere.body).toBe(201);
      expect((elsewhere.json() as { data: Row }).data['number']).toBe('WD-1002');
    });

    it('lets the CRM admin and the sales manager note what the office did, and nothing else of a cancellation; a rep reads none of it', async () => {
      const id = Number((await one(`SELECT id FROM crm_withdrawals WHERE number = 'WD-1001'`))['id']);
      expect(said(await patch('tessa', 'withdrawals', id, { checked: true, order_id: q['early']!.id, staff_note: 'Matched to the quote' }))).toBe('ok');
      expect(said(await patch('ivy', 'withdrawals', id, { staff_note: 'Called back' }))).toBe('ok');
      const row = await one(`SELECT * FROM crm_withdrawals WHERE id = ${String(id)}`);
      expect([flag(row['checked']), Number(row['order_id']), row['staff_note'], row['checked_by']]).toEqual([true, q['early']!.id, 'Called back', 'Tessa Marlow']);
      expect(row['checked_at']).not.toBeNull();
      // What the customer declared is kept as typed.
      for (const [person, values] of [
        ['tessa', { name: 'Somebody else' }],
        ['ivy', { email: 'other@harbourline-dental.co.uk' }],
        ['ivy', { order_ref: 'Q-2002' }],
        ['tessa', { scope: 'all' }],
      ] as const) expect(said(await patch(person, 'withdrawals', id, values)), `${person} ${Object.keys(values)[0]!}`).toMatch(/^403/);
      expect((await one(`SELECT name, email, order_ref, scope FROM crm_withdrawals WHERE id = ${String(id)}`))).toEqual({ name: 'Jo Becker', email: JO, order_ref: 'Q-1001 (chairs)', scope: 'some' });
      for (const person of ['tessa', 'ivy']) expect(listOf(await get(person, 'withdrawals')).length, person).toBe(2);
      expect(said(await get('dana', 'withdrawals'))).toMatch(/^403/);
      expect(said(await get('dana', 'withdrawals', `/${String(id)}`))).toMatch(/^40[34]/);
    });

    it('mails the texts as published when the "quote accepted" e-mail goes, and the consumer parts only while they show', async () => {
      await s.mails();
      // The consumer parts off, said by the CRM admin (whatever a fresh install held).
      expect(said(await patch('tessa', 'settings', settingsId, { sells_eu: false }))).toBe('ok');
      const blocks = ['Your right to withdraw', WITHDRAWAL_INFO, 'Model withdrawal form', 'Legal guarantee'];
      // Accepted under version 2; version 3 published before the mail goes: the mail carries the texts it goes with.
      const off = await sentQuote();
      expect(said(await accept(off, 2))).toBe('ok');
      expect(await publish({ terms: TERMS[3] })).toBe(3);
      const first = (await s.mails()).filter((mail) => mail.templateKey === 'crm-quote-accepted');
      expect(first.map((mail) => mail.to)).toEqual([RUTH]);
      expect(first[0]!.text).toContain('Terms and conditions');
      expect(first[0]!.text).toContain(TERMS[3]);
      expect(first[0]!.text).not.toContain(TERMS[2]);
      for (const words of blocks) expect(first[0]!.text, words).not.toContain(words);
      // On: the withdrawal information, the EU's model form and the legal guarantee come with the terms.
      expect(said(await patch('tessa', 'settings', settingsId, { sells_eu: true }))).toBe('ok');
      const on = await sentQuote();
      expect(said(await accept(on, 3))).toBe('ok');
      const second = (await s.mails()).filter((mail) => mail.templateKey === 'crm-quote-accepted');
      expect(second.map((mail) => mail.to)).toEqual([RUTH]);
      expect(second[0]!.text).toContain(TERMS[3]);
      for (const words of blocks) expect(second[0]!.text, words).toContain(words);
      expect(said(await patch('tessa', 'settings', settingsId, { sells_eu: false }))).toBe('ok');
    });
  });
}

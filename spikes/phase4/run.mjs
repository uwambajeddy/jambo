// Runs the Phase 4 desktop spikes and writes out/results.json.
// Usage: node spikes/phase4/run.mjs   (Node 22.5+ with node:sqlite; no packages, no network)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as L from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'jambo-spike-'));
fs.mkdirSync(OUT, { recursive: true });
const R = { env: {}, canon: {}, packs: {}, variants: [], queries: {}, firstLaunch: {}, userDb: {}, mapping: {}, parser: {}, images: [], contrast: [] };
const log = (...a) => console.log(...a);

R.env = {
  node: process.version, sqlite: new DatabaseSync(':memory:').prepare('select sqlite_version() v').get().v,
  cpu: os.cpus()[0].model, cores: os.cpus().length, memGB: +(os.totalmem() / 2 ** 30).toFixed(1), platform: `${os.type()} ${os.release()}`,
  note: 'Desktop measurements. They show relative cost and correctness, not phone timings.',
};

// ---------- canon ----------
const counts = L.chapterCounts(7);
let ot = 0, nt = 0, chapters = 0;
for (const [u, , nch, total, t] of L.CANON) {
  const s = counts[u].reduce((a, b) => a + b, 0);
  if (s !== total) throw new Error(`book ${u}: ${s} != ${total}`);
  chapters += nch; if (t === 'OT') ot += total; else nt += total;
}
R.canon = { books: L.CANON.length, chapters, otVerses: ot, ntVerses: nt, verses: ot + nt, psa119: counts.PSA[118] };
log('canon', R.canon);

// ---------- packs ----------
const TA = L.makeTranslation({ id: 'TSTA', seed: 101, omit: L.OMITTED_IN_A, splits: [{ book: '3JN', ch: 1, addVerse: 15 }] });
const TB = L.makeTranslation({ id: 'TSTB', seed: 202, bridges: [{ book: 'NEH', ch: 7, v: 67, vEnd: 68 }] });
const deflated = (f) => zlib.deflateRawSync(fs.readFileSync(f), { level: 9 }).length;
const textBytes = (tr) => tr.verses.reduce((a, x) => a + Buffer.byteLength(x.text), 0);
for (const tr of [TA, TB]) {
  const f = path.join(WORK, tr.id.toLowerCase() + '.db');
  const p = L.buildPack(f, tr);
  R.packs[tr.id] = { verses: p.verseCount, omissions: tr.omissions.length, textMB: +(textBytes(tr) / 1e6).toFixed(2), fileMB: +(p.bytes / 1e6).toFixed(2), deflateMB: +(deflated(f) / 1e6).toFixed(2), buildMs: Math.round(p.buildMs), sha256: p.sha256, file: f };
  log('pack', tr.id, R.packs[tr.id]);
}
// table-level breakdown (dbstat)
try {
  const db = new DatabaseSync(R.packs.TSTB.file, { readOnly: true });
  R.packs.TSTB.breakdown = db.prepare("SELECT CASE WHEN name LIKE 'verses_fts%' THEN 'search index' WHEN name LIKE 'sqlite_autoindex%' OR name LIKE 'sqlite_stat%' THEN 'other' ELSE name END AS part, SUM(pgsize) AS bytes FROM dbstat GROUP BY part ORDER BY bytes DESC").all()
    .map((r) => ({ part: r.part, MB: +(r.bytes / 1e6).toFixed(2) }));
  db.close();
} catch (e) { R.packs.TSTB.breakdown = 'dbstat unavailable: ' + e.message; }

// ---------- storage variants (TSTB) ----------
const variants = [
  { name: 'Layout offsets + FTS detail=full + prefix 2,3 (baseline)', opts: {} },
  { name: 'Layout inline text + FTS full + prefix', opts: { layout: 'A' } },
  { name: 'Layout offsets + FTS full, no prefix index', opts: { fts: { detail: 'full' } } },
  { name: 'Layout offsets + FTS detail=column + prefix', opts: { fts: { detail: 'column', prefix: '2 3' } } },
  { name: 'Layout offsets + FTS detail=column, no prefix', opts: { fts: { detail: 'column' } } },
  { name: 'Layout offsets, no search index', opts: { withFts: false } },
];
for (const [i, v] of variants.entries()) {
  const f = path.join(WORK, `var${i}.db`);
  const p = L.buildPack(f, TB, v.opts);
  R.variants.push({ name: v.name, fileMB: +(p.bytes / 1e6).toFixed(2), deflateMB: +(deflated(f) / 1e6).toFixed(2), buildMs: Math.round(p.buildMs), file: f });
}
log('variants', R.variants.map((v) => [v.name, v.fileMB, v.deflateMB]));

// ---------- queries ----------
const dbB = new DatabaseSync(R.packs.TSTB.file, { readOnly: true });
const dbA = new DatabaseSync(R.packs.TSTA.file, { readOnly: true });
const ord = L.BOOK_ORD;
const chapterCases = [['PSA', 119], ['GEN', 1], ['EST', 8], ['ISA', 40], ['PSA', 117]];
R.queries.chapterLoad = chapterCases.map(([u, c]) => {
  const ch = L.loadChapter(dbB, ord[u], c);
  const items = L.verseItems(ch);
  return {
    chapter: `${u} ${c}`, verses: ch.rows.length, blocks: ch.blocks.length, verseItems: items.length,
    chars: ch.rows.reduce((a, r) => a + r.text.length, 0),
    loadAndModelMs: L.timeIt(() => L.loadChapter(dbB, ord[u], c), 200),
    loadModelAndVerseItemsMs: L.timeIt(() => L.verseItems(L.loadChapter(dbB, ord[u], c)), 200),
  };
});
// inline layout variant for Psalm 119
{
  const dbI = new DatabaseSync(R.variants[1].file, { readOnly: true });
  R.queries.chapterLoadInlinePsa119 = L.timeIt(() => L.loadChapter(dbI, ord.PSA, 119), 200);
  dbI.close();
}
// open cost
R.queries.openPackMs = L.timeIt(() => { const d = new DatabaseSync(R.packs.TSTB.file, { readOnly: true }); d.prepare('SELECT value FROM pack_meta WHERE key=?').get('edition'); d.close(); }, 30);

// word frequencies for realistic search terms
const freq = new Map();
for (const x of TB.verses) for (const w of x.text.match(/[\p{L}\p{N}]+/gu)) { const f = L.fold(w); freq.set(f, (freq.get(f) || 0) + 1); }
const ranked = [...freq.entries()].filter(([w]) => w.length >= 3).sort((a, b) => b[1] - a[1]);
const rankWord = (r) => ranked[r - 1][0];
const ntStartB = dbB.prepare('SELECT MIN(vid) AS v FROM verses WHERE book_ord=?').get(ord.MAT).v;
function searchFns(db, ntStart) {
  const page = db.prepare('SELECT v.vid, v.book_ord, v.chapter, v.verse, v.text FROM verses_fts JOIN verses v ON v.vid = verses_fts.rowid WHERE verses_fts MATCH ? AND verses_fts.rowid > ? ORDER BY verses_fts.rowid LIMIT 50');
  const count = db.prepare('SELECT count(*) AS n, sum(rowid < ?) AS ot FROM verses_fts WHERE verses_fts MATCH ?');
  return { page: (q, after = 0) => page.all(q, after), count: (q) => count.get(ntStart, q) };
}
const SB = searchFns(dbB, ntStartB);
const SA = searchFns(dbA, dbA.prepare('SELECT MIN(vid) AS v FROM verses WHERE book_ord=?').get(ord.MAT).v);
const searchCases = [
  ['most common word', rankWord(1)], ['rank-20 word', rankWord(20)], ['rank-500 word', rankWord(500)], ['rare word (rank 8000)', rankWord(8000)],
  ['prefix "forgiv"', 'forgiv'], ['2-letter prefix "fo"', 'fo'], ['two words', `${rankWord(10)} ${rankWord(200)}`],
  ['three words, last partial', `${rankWord(5)} ${rankWord(60)} ${rankWord(300).slice(0, 3)}`], ['accent-free "lumiere"', 'lumiere'], ['accented "Lumière"', 'Lumière'],
  ['punctuation "forgive,"', 'forgive,'],
];
R.queries.search = searchCases.map(([label, input]) => {
  const q = L.buildMatch(input);
  const first = SB.page(q);
  const c = SB.count(q);
  return { label, input, match: q, total: c.n, ot: c.ot, nt: c.n - c.ot, firstPage: first.length,
    firstPageMs: L.timeIt(() => SB.page(q), 60), countMs: L.timeIt(() => SB.count(q), 30) };
});
// deep page (keyset) for the most common word
{
  const q = L.buildMatch(rankWord(1));
  let after = 0, rows; for (let i = 0; i < 20; i++) { rows = SB.page(q, after); after = rows[rows.length - 1].vid; }
  R.queries.deepPage21Ms = L.timeIt(() => SB.page(q, after), 60);
}
// both translations: one query per pack, merged in canonical order
R.queries.allTranslations = ['most common word', 'prefix "forgiv"', 'two words'].map((label) => {
  const input = searchCases.find((c) => c[0] === label)[1];
  const q = L.buildMatch(input);
  const run = () => {
    const a = SA.page(q).map((r) => ({ ...r, t: 'TSTA' })), b = SB.page(q).map((r) => ({ ...r, t: 'TSTB' }));
    return [...a, ...b].sort((x, y) => x.book_ord - y.book_ord || x.chapter - y.chapter || x.verse - y.verse || (x.t < y.t ? -1 : 1)).slice(0, 50);
  };
  const runCount = () => [SA.count(q), SB.count(q)];
  return { label, firstPageMs: L.timeIt(run, 60), countMs: L.timeIt(runCount, 30) };
});
// FTS variants: prefix and common-word query cost without a prefix index / with detail=column
R.queries.variantSearch = [0, 2, 3, 4].map((i) => {
  const d = new DatabaseSync(R.variants[i].file, { readOnly: true });
  const S = searchFns(d, ntStartB);
  const res = { variant: R.variants[i].name };
  for (const [label, input] of [['2-letter prefix "fo"', 'fo'], ['prefix "forgiv"', 'forgiv'], ['most common word', rankWord(1)]]) {
    const q = L.buildMatch(input);
    res[label] = { firstPageMs: L.timeIt(() => S.page(q), 40).median, countMs: L.timeIt(() => S.count(q), 15).median };
  }
  // does highlight() still mark the right words?
  const h = d.prepare("SELECT highlight(verses_fts, 0, '[', ']') AS h FROM verses_fts WHERE verses_fts MATCH ? LIMIT 20").all(L.buildMatch('forgiv'));
  res.highlightOk = h.every((r) => /\[[^\]]*forgiv[^\]]*\]/i.test(r.h));
  d.close();
  return res;
});
// JS emphasis agrees with FTS matches (every result has a mark for every query word)
{
  let checked = 0, bad = 0;
  for (const [, input] of searchCases) {
    const q = L.buildMatch(input); const toks = input.match(/[\p{L}\p{N}]+/gu);
    for (const r of SB.page(q)) {
      checked++;
      const marks = L.highlightTerms(r.text, input).map(([s, e]) => L.fold(r.text.slice(s, e)));
      const ok = toks.every((t, i) => marks.some((m) => (i === toks.length - 1 ? m.startsWith(L.fold(t)) : m === L.fold(t))));
      if (!ok) bad++;
    }
  }
  R.queries.emphasisCheck = { resultsChecked: checked, mismatches: bad };
}
// reference parse + lookup (parse, then fetch the target verse)
{
  const vcq = dbB.prepare('SELECT verse_count FROM chapters WHERE book_ord=? AND chapter=?');
  const vc = (u, c) => vcq.get(ord[u], c).verse_count;
  const inputs = ['John 3:16', 'jn 3 16', 'Jhn 3.16', '1 John 1:9', 'Song of Songs 2', 'Ps 23', 'Rom 8', 'Ruth', 'Matt 5:3–7:29', 'Phil', 'John 30', '3:16'];
  const chq = dbB.prepare('SELECT first_vid, last_vid FROM chapters WHERE book_ord=? AND chapter=?');
  const inRange = dbB.prepare('SELECT vid FROM verses WHERE vid BETWEEN ? AND ? AND verse<=? ORDER BY vid DESC LIMIT 1');
  const look = { get: (b, c, v) => { const k = chq.get(b, c); return inRange.get(k.first_vid, k.last_vid, v); } };
  R.queries.referenceLookupMs = L.timeIt(() => { for (const s of inputs) { const r = L.parseReference(s, { verseCount: vc }); if (r.type === 'go') look.get(ord[r.usfm], r.ch, r.v ?? 1); } }, 200);
  R.queries.referenceLookupMs.note = `time for all ${inputs.length} inputs together`;
}
dbA.close(); dbB.close();
log('queries done');

// ---------- first-launch preparation proxy (OFF-002, OFF-003, NFR-004) ----------
{
  const samples = { copy: [], sha: [], quick: [] };
  for (let i = 0; i < 5; i++) {
    const dir = fs.mkdtempSync(path.join(WORK, 'install-'));
    for (const id of ['TSTA', 'TSTB']) {
      const src = R.packs[id].file, dst = path.join(dir, id + '.db');
      let t = performance.now(); fs.copyFileSync(src, dst); samples.copy.push(performance.now() - t);
      t = performance.now(); const ok = L.sha256File(dst) === R.packs[id].sha256; samples.sha.push(performance.now() - t);
      if (!ok) throw new Error('checksum mismatch');
      t = performance.now(); const d = new DatabaseSync(dst, { readOnly: true }); const q = d.prepare('PRAGMA quick_check').get(); d.close(); samples.quick.push(performance.now() - t);
      if (Object.values(q)[0] !== 'ok') throw new Error('quick_check failed');
    }
  }
  R.firstLaunch = { perPackCopyMs: L.stats(samples.copy), perPackSha256Ms: L.stats(samples.sha), perPackQuickCheckMs: L.stats(samples.quick) };
}

// ---------- user DB ----------
function runChild(args, killAfterMs, waitFor) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [path.join(HERE, 'child.mjs'), ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '', killed = false, timer = null; const lines = [];
    c.stdout.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); lines.push(l); if (l === waitFor && !timer) timer = setTimeout(() => { killed = true; c.kill('SIGKILL'); }, killAfterMs); }
    });
    let err = ''; c.stderr.on('data', (d) => (err += d));
    if (!waitFor) timer = setTimeout(() => { killed = true; c.kill('SIGKILL'); }, killAfterMs);
    c.on('exit', (code) => resolve({ lines, killed, code, err }));
  });
}
const rnd = L.mulberry32(5);
// 1. pragmas + migrations
{
  const f = path.join(WORK, 'user.db');
  const db = L.openUserDb(f);
  L.migrate(db, f, L.USER_MIGRATIONS.slice(0, 1));
  for (let i = 0; i < 50; i++) L.saveItem(db, { kind: 'bookmark', translation: 'TSTA', book: 'PSA', chapter: 23, verseStart: 1, verseEnd: 6, text: 'synthetic ' + i });
  const pragmas = { journal: db.prepare('PRAGMA journal_mode').get().journal_mode, fk: db.prepare('PRAGMA foreign_keys').get().foreign_keys, version: L.userVersion(db) };
  const m = L.migrate(db, f, L.USER_MIGRATIONS);
  const after = { version: L.userVersion(db), rows: db.prepare('SELECT count(*) n FROM saved_items').get().n, backupExists: fs.existsSync(m.backup), integrity: db.prepare('PRAGMA integrity_check').get().integrity_check };
  // failing migration: must roll back completely
  const bad = [...L.USER_MIGRATIONS, 'CREATE TABLE plan_progress(id TEXT PRIMARY KEY); INSERT INTO no_such_table VALUES(1);'];
  let failedAt = null; try { L.migrate(db, f, bad); } catch (e) { failedAt = e.failedAt; }
  const rolledBack = { version: L.userVersion(db), planTableExists: !!db.prepare("SELECT 1 FROM sqlite_master WHERE name='plan_progress'").get(), rows: db.prepare('SELECT count(*) n FROM saved_items').get().n };
  // foreign key enforced
  let fkRejected = false; try { db.prepare("INSERT INTO session_chapters VALUES('missing','JHN',3)").run(); } catch { fkRejected = true; }
  db.close();
  R.userDb.migrations = { pragmas, v1to2: { ...after, backupFile: path.basename(m.backup) }, failingMigration: { failedAt, ...rolledBack }, foreignKeyRejected: fkRejected };
}
// 2. kill during a migration (20 runs)
{
  let ok = 0, runs = 20, killedMid = 0;
  for (let i = 0; i < runs; i++) {
    const f = path.join(WORK, `mig-${i}.db`);
    const db = L.openUserDb(f); L.migrate(db, f, L.USER_MIGRATIONS, { backup: false }); L.saveItem(db, { kind: 'bookmark', translation: 'TSTA', book: 'JHN', chapter: 1, verseStart: 1, verseEnd: 1, text: 'x' }); db.close();
    const r = await runChild(['migrate', f], 30 + rnd() * 400, 'began');
    if (!r.lines.includes('committed')) killedMid++;
    const d = L.openUserDb(f);
    const v = L.userVersion(d), t = !!d.prepare("SELECT 1 FROM sqlite_master WHERE name='plan_progress'").get(), n = d.prepare('SELECT count(*) n FROM saved_items').get().n, ic = d.prepare('PRAGMA integrity_check').get().integrity_check;
    d.close();
    if (v === L.USER_MIGRATIONS.length && !t && n === 1 && ic === 'ok') ok++;
  }
  R.userDb.killDuringMigration = { runs, killedMidTransaction: killedMid, intactAfterRestart: ok };
}
// 3. force stop while saving (NFR-012: 100 runs)
{
  const f = path.join(WORK, 'force.db');
  let acked = 0, lost = 0, integrityFails = 0;
  for (let i = 0; i < 100; i++) {
    const r = await runChild(['save', f], 20 + rnd() * 250, 'ready');
    const ids = r.lines.filter((l) => l.startsWith('ok ')).map((l) => l.slice(3));
    acked += ids.length;
    const d = L.openUserDb(f);
    const has = d.prepare('SELECT 1 FROM saved_items WHERE id=?');
    for (const id of ids) if (!has.get(id)) lost++;
    if (d.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') integrityFails++;
    d.close();
  }
  R.userDb.forceStop = { runs: 100, savesAcknowledged: acked, savesLost: lost, integrityFailures: integrityFails, synchronous: 'NORMAL', journal: 'WAL' };
}
// 4. pack update killed at random moments (OFF-005) + start-up recovery
{
  const runs = 30; let recovered = 0; const outcomes = {};
  const oldEd = R.variants[2].file; // stands in for the previous edition
  const newEd = R.packs.TSTB.file, newSha = R.packs.TSTB.sha256;
  const ensurePack = (final, bundled, sha) => {
    if (fs.existsSync(final) && L.sha256File(final) === sha) { fs.rmSync(final + '.new', { force: true }); return 'ok'; }
    if (fs.existsSync(final + '.new') && L.sha256File(final + '.new') === sha) { fs.renameSync(final + '.new', final); return 'finished-swap'; }
    fs.copyFileSync(bundled, final + '.new');
    if (L.sha256File(final + '.new') !== sha) return 'failed';
    fs.renameSync(final + '.new', final); return 'reinstalled';
  };
  for (let i = 0; i < runs; i++) {
    const final = path.join(WORK, `swap-${i}.db`);
    fs.copyFileSync(oldEd, final);
    const r = await runChild(['swap', final, newEd, newSha], rnd() * 60, 'start');
    const stage = r.lines[r.lines.length - 1] || 'none';
    const res = ensurePack(final, newEd, newSha);
    outcomes[`${stage}->${res}`] = (outcomes[`${stage}->${res}`] || 0) + 1;
    if (L.sha256File(final) === newSha) recovered++;
  }
  R.userDb.packUpdateKill = { runs, validPackAfterRecovery: recovered, outcomes };
}
// 5. replacing a content pack does not touch user data (OFF-008)
{
  const f = path.join(WORK, 'sep-user.db');
  const db = L.openUserDb(f); L.migrate(db, f); L.saveItem(db, { kind: 'highlight', translation: 'TSTB', book: 'PSA', chapter: 23, verseStart: 1, verseEnd: 1, color: 'sage', text: 's' });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); db.close();
  const before = L.sha256File(f);
  const pack = path.join(WORK, 'sep-pack.db'); fs.copyFileSync(R.variants[2].file, pack); fs.copyFileSync(R.packs.TSTB.file, pack + '.new'); fs.renameSync(pack + '.new', pack);
  R.userDb.contentSeparation = { userDbUnchangedByPackSwap: before === L.sha256File(f) };
}
// 6. erase check (DATA-004, DATA-007): is deleted text still readable anywhere in the files?
{
  const scan = (base, marker) => ['', '-wal', '-shm'].some((s) => fs.existsSync(base + s) && fs.readFileSync(base + s).includes(Buffer.from(marker)));
  const once = (vi, rep, { secureFromOpen, how }) => {
    const f = path.join(WORK, `erase-${vi}-${rep}.db`);
    const db = L.openUserDb(f, { secureDelete: secureFromOpen }); L.migrate(db, f);
    const marker = `ZQX${vi}${rep}Q`; // short marker: catches partly overwritten leftovers too
    for (let i = 0; i < 200 + rep * 37; i++) L.saveItem(db, { kind: 'highlight', translation: 'TSTA', book: 'JHN', chapter: 3, verseStart: 16, verseEnd: 16, color: 'rose', text: `${marker} ${i} ${'pad '.repeat(10 + rep * 7)}` });
    for (let i = 0; i < 40; i++) db.prepare('INSERT INTO recent_searches VALUES(?, ?, ?)').run('r' + i, `S${marker} ${i}`, L.nowIso());
    if (how === 'plain') { db.exec('BEGIN'); db.exec('DELETE FROM saved_items; DELETE FROM recent_searches; DELETE FROM change_log;'); db.exec('COMMIT'); db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); }
    else if (how === 'history') { db.exec('BEGIN IMMEDIATE'); db.exec('DELETE FROM recent_searches; DELETE FROM reading_sessions; DELETE FROM daily_totals; DELETE FROM chapter_completions;'); db.exec('COMMIT'); db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); }
    else L.deleteEverything(db, how);
    const target = how === 'history' ? 'S' + marker : marker;
    const open = scan(f, target); db.close();
    return open || scan(f, target);
  };
  const variants = [
    ['Plain DELETE', { secureFromOpen: false, how: 'plain' }],
    ['secure_delete switched on only at deletion', { secureFromOpen: false, how: { secure: true, vacuum: false } }],
    ['secure_delete on from open', { secureFromOpen: true, how: { secure: true, vacuum: false } }],
    ['secure_delete on from open + VACUUM', { secureFromOpen: true, how: { secure: true, vacuum: true } }],
    ['Delete reading history only, secure_delete on from open', { secureFromOpen: true, how: 'history' }],
  ];
  R.userDb.erase = variants.map(([label, o], vi) => { let found = 0; for (let rep = 0; rep < 5; rep++) if (once(vi, rep, o)) found++; return { variant: label, runs: 5, runsWithDeletedTextStillInFile: found }; });
  // cost of Delete everything on a large history (desktop)
  const f = path.join(WORK, 'big-history.db');
  const make = () => {
    for (const s of ['', '-wal', '-shm']) fs.rmSync(f + s, { force: true });
    const db = L.openUserDb(f); L.migrate(db, f);
    db.exec('BEGIN');
    const ses = db.prepare("INSERT INTO reading_sessions VALUES(?,?,?,?,?,?,?,?,?,NULL)"), sc = db.prepare('INSERT INTO session_chapters VALUES(?,?,?)');
    for (let i = 0; i < 1825; i++) { const id = L.uuid(), ts = L.nowIso(); ses.run(id, ts, ts, '2026-01-01', 600, 'TSTA', 'chapter', ts, ts); sc.run(id, 'JHN', 1 + (i % 21)); }
    const it = db.prepare("INSERT INTO saved_items(id,kind,translation,book,chapter,verse_start,verse_end,color,text_snapshot,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
    for (let i = 0; i < 2000; i++) { const ts = L.nowIso(); it.run(L.uuid(), 'highlight', 'TSTA', 'PSA', 1 + (i % 150), 1, 2, 'sage', 'x'.repeat(220), ts, ts); }
    const cl = db.prepare("INSERT INTO change_log(entity,entity_id,op,at) VALUES('saved_items',?,'insert',?)");
    for (let i = 0; i < 6000; i++) cl.run(L.uuid(), L.nowIso());
    db.exec('COMMIT'); db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    return db;
  };
  let db = make(); const sizeMB = +(fs.statSync(f).size / 1e6).toFixed(2);
  let t = performance.now(); L.deleteEverything(db, { secure: true, vacuum: false }); const noVac = performance.now() - t; db.close();
  db = make(); t = performance.now(); L.deleteEverything(db, { secure: true, vacuum: true }); const withVac = performance.now() - t; db.close();
  R.userDb.eraseCost = { history: '5 years of sessions (1,825), 2,000 saved items, 6,000 change-log rows', fileMB: sizeMB, deleteMs: Math.round(noVac), deleteAndVacuumMs: Math.round(withVac) };
}
log('user db done', R.userDb);

// ---------- mapping (SAVE-015 to SAVE-018) ----------
{
  const A = L.mappingIndex(TA), B = L.mappingIndex(TB);
  const cases = [
    ['TSTB MAT 17:20 (one-to-one)', { book: 'MAT', ch: 17, vStart: 20, vEnd: 20 }, B, A, true],
    ['TSTB MAT 17:21 (omitted in TSTA)', { book: 'MAT', ch: 17, vStart: 21, vEnd: 21 }, B, A, false],
    ['TSTB MAT 17:20-22 (partly maps)', { book: 'MAT', ch: 17, vStart: 20, vEnd: 22 }, B, A, false],
    ['TSTA NEH 7:68 (bridge in TSTB)', { book: 'NEH', ch: 7, vStart: 68, vEnd: 68 }, A, B, false],
    ['TSTB NEH 7:67-68 bridge', { book: 'NEH', ch: 7, vStart: 67, vEnd: 67 }, B, A, false],
    ['TSTA 3JN 1:15 (split verse)', { book: '3JN', ch: 1, vStart: 15, vEnd: 15 }, A, B, false],
    ['TSTB 3JN 1:14 (split in TSTA)', { book: '3JN', ch: 1, vStart: 14, vEnd: 14 }, B, A, false],
    ['TSTA PSA 23:1-6 (one-to-one range)', { book: 'PSA', ch: 23, vStart: 1, vEnd: 6 }, A, B, true],
  ];
  R.mapping.cases = cases.map(([label, it, s, d, expect]) => { const r = L.mapItem(it, s, d); return { label, reliable: r.reliable, reason: r.reason || null, expected: expect, pass: r.reliable === expect }; });
  // whole-Bible sweep: every single-verse item from TSTB into TSTA
  let mapped = 0, not = 0; const reasons = {};
  for (const x of TB.verses) { const r = L.mapItem({ book: x.book, ch: x.ch, vStart: x.v, vEnd: x.v }, B, A); if (r.reliable) mapped++; else { not++; reasons[r.reason] = (reasons[r.reason] || 0) + 1; } }
  R.mapping.sweepTSTBtoTSTA = { mapped, notMapped: not, reasons };
}

// ---------- illustrations (asset audit) ----------
{
  const dir = path.join(HERE, '..', '..', 'Illustrations');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.toLowerCase().endsWith('.png'))) {
    const b = fs.readFileSync(path.join(dir, f));
    R.images.push({ file: f, bytes: b.length, width: b.readUInt32BE(16), height: b.readUInt32BE(20), bitDepth: b[24], colorType: { 2: 'RGB', 6: 'RGBA', 3: 'palette', 0: 'grey', 4: 'grey+alpha' }[b[25]] });
  }
}

// ---------- contrast audit of Phase 3 colour tokens (NFR-016) ----------
{
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  const T = {
    light: { page: '#FFFCF6', desk: '#F3EDE2', tx: '#2A2331', s2: '#5C5266', vn: '#5E4D7E', ac: '#6A4FA3', ol: '#857B90', err: '#A3323A', ok: '#3E6B4E', primTop: '#7D63B8', primBot: '#62489C', primTx: '#FFFFFF', H: { lavender: '#DFCFF7', sage: '#CBE7D3', rose: '#F6D0DC', sky: '#CCE0F6', honey: '#F5E2A0' } },
    dark: { page: '#211E28', desk: '#17151D', tx: '#ECE6F1', s2: '#B6ACC2', vn: '#BDB0DC', ac: '#B9A5DC', ol: '#8A8096', err: '#F2A7A0', ok: '#A8D8B6', primTop: '#C6B4E6', primBot: '#AC95D6', primTx: '#1C1724', H: { lavender: '#3F3559', sage: '#2D4637', rose: '#4E303C', sky: '#2C3D55', honey: '#4A4125' } },
  };
  for (const [theme, t] of Object.entries(T)) {
    const add = (what, fg, bg, need) => R.contrast.push({ theme, what, ratio: ratio(fg, bg), need, pass: ratio(fg, bg) >= need });
    for (const bgName of ['page', 'desk']) {
      add(`Body text on ${bgName}`, t.tx, t[bgName], 4.5); add(`Secondary text on ${bgName}`, t.s2, t[bgName], 4.5);
      add(`Verse numbers on ${bgName}`, t.vn, t[bgName], 4.5); add(`Accent (selection underline) on ${bgName}`, t.ac, t[bgName], 3);
      add(`Field outline on ${bgName}`, t.ol, t[bgName], 3); add(`Error text on ${bgName}`, t.err, t[bgName], 4.5); add(`Success text on ${bgName}`, t.ok, t[bgName], 4.5);
    }
    for (const [n, h] of Object.entries(t.H)) { add(`Body text on ${n} highlight`, t.tx, h, 4.5); add(`Verse number on ${n} highlight`, t.vn, h, 4.5); add(`Selection underline on ${n} highlight`, t.ac, h, 3); }
    add('Primary button text (top of gradient)', t.primTx, t.primTop, 4.5); add('Primary button text (bottom of gradient)', t.primTx, t.primBot, 4.5);
  }
}

for (const p of Object.values(R.packs)) p.file = path.basename(p.file);
for (const v of R.variants) v.file = path.basename(v.file);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(R, null, 2));
fs.rmSync(WORK, { recursive: true, force: true });
log('wrote', path.join(OUT, 'results.json'));

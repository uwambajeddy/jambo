import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openNodeDriver } from './testing/nodeDriver.ts';
import { migrate, MigrationError, userVersion } from './migrate.ts';
import { backupInto, deleteEverything, prepareUserDb, upgradeBackupName } from './userDb.ts';
import { USER_DB_MIGRATIONS, USER_DB_TABLES } from './userSchema.ts';
import { ChangeFeed, type Change } from './changeLog.ts';
import { createSavedItemsRepository } from './repositories/savedItems.ts';
import { createSettingsRepository } from './repositories/settings.ts';
import type { RepoContext } from './repositories/context.ts';
import type { SqlDriver } from './driver.ts';

function tempFile(name: string): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jambo-db-')), name);
}

function context(db: SqlDriver): RepoContext & { feed: ChangeFeed } {
  let tick = 0;
  let id = 0;
  return {
    db,
    feed: new ChangeFeed(),
    now: () => new Date(Date.UTC(2026, 11, 18, 9, 0, tick++)).toISOString(),
    newId: () => `id-${++id}`,
  };
}

const changeLogCount = (db: SqlDriver) =>
  db.get<{ n: number }>('SELECT count(*) AS n FROM change_log')?.n ?? -1;

test('a fresh database migrates to the latest version with every table', () => {
  const db = openNodeDriver(tempFile('user.db'));
  const { migration } = prepareUserDb(db);
  assert.deepEqual(migration, { from: 0, to: USER_DB_MIGRATIONS.length });
  assert.equal(userVersion(db), USER_DB_MIGRATIONS.length);
  for (const table of USER_DB_TABLES) {
    assert.ok(
      db.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", [table]),
      `missing ${table}`,
    );
  }
  db.close();
});

test('secure delete, WAL and foreign keys are on after open (P4-03)', () => {
  const db = openNodeDriver(tempFile('user.db'));
  prepareUserDb(db);
  assert.equal(db.get<{ secure_delete: number }>('PRAGMA secure_delete')?.secure_delete, 1);
  assert.equal(db.get<{ journal_mode: string }>('PRAGMA journal_mode')?.journal_mode, 'wal');
  assert.equal(db.get<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys, 1);
  db.close();
});

test('reopening an up-to-date database runs no migration and no backup', () => {
  const file = tempFile('user.db');
  prepareUserDb(openNodeDriver(file)).db.close();
  let backups = 0;
  const db = openNodeDriver(file);
  const { migration } = prepareUserDb(db, { beforeUpgrade: () => backups++ });
  assert.equal(migration.from, migration.to);
  assert.equal(backups, 0);
  db.close();
});

test('upgrades from every earlier version, backing up first', () => {
  const steps = [
    'CREATE TABLE a(x INTEGER)',
    'CREATE TABLE b(y INTEGER)',
    'ALTER TABLE a ADD COLUMN z TEXT',
  ];
  for (let start = 0; start < steps.length; start++) {
    const db = openNodeDriver(':memory:');
    migrate(db, steps.slice(0, start));
    const backedUpFrom: number[] = [];
    const result = migrate(db, steps, (from) => backedUpFrom.push(from));
    assert.deepEqual(result, { from: start, to: steps.length });
    assert.deepEqual(backedUpFrom, start > 0 ? [start] : []);
    assert.ok(db.get("SELECT 1 FROM pragma_table_info('a') WHERE name='z'"));
    db.close();
  }
});

test('a failing migration rolls back whole and leaves the version unchanged', () => {
  const db = openNodeDriver(':memory:');
  migrate(db, ['CREATE TABLE a(x INTEGER)']);
  const broken = [
    'CREATE TABLE a(x INTEGER)',
    'CREATE TABLE b(y INTEGER); INSERT INTO missing VALUES(1);',
  ];
  assert.throws(
    () => migrate(db, broken),
    (e: unknown) => e instanceof MigrationError && e.failedVersion === 2,
  );
  assert.equal(userVersion(db), 1);
  assert.equal(db.get("SELECT 1 FROM sqlite_master WHERE name='b'"), undefined);
  db.close();
});

test('refuses a database from a newer app version', () => {
  const db = openNodeDriver(':memory:');
  db.exec('PRAGMA user_version=99');
  assert.throws(() => migrate(db, USER_DB_MIGRATIONS), /newer than this app/);
  db.close();
});

test('each repository write adds exactly one change-log entry and notifies after commit', () => {
  const db = openNodeDriver(tempFile('user.db'));
  prepareUserDb(db);
  const ctx = context(db);
  const seen: Change[] = [];
  ctx.feed.subscribe((changes) => seen.push(...changes));
  const saved = createSavedItemsRepository(ctx);
  const settings = createSettingsRepository(ctx);
  const item = {
    kind: 'highlight' as const,
    translation: 'TSTA',
    book: 'JHN',
    chapter: 3,
    verseStart: 16,
    verseEnd: 16,
    color: 'amber',
    textSnapshot: 'Synthetic fixture text, not Scripture.',
  };

  const id = saved.add(item);
  assert.equal(changeLogCount(db), 1);
  assert.ok(saved.setColor(id, 'green'));
  assert.equal(changeLogCount(db), 2);
  assert.ok(saved.remove(id));
  assert.equal(changeLogCount(db), 3);
  assert.equal(saved.remove(id), false, 'a second remove changes nothing');
  assert.equal(changeLogCount(db), 3);
  settings.set('theme', 'dark');
  settings.set('theme', 'light');
  assert.equal(changeLogCount(db), 5);
  assert.equal(settings.get('theme'), 'light');
  assert.deepEqual(
    seen.map((c) => `${c.entity}:${c.op}`),
    [
      'saved_items:insert',
      'saved_items:update',
      'saved_items:delete',
      'settings:insert',
      'settings:update',
    ],
  );
  assert.deepEqual(saved.listForChapter('JHN', 3), []);
  db.close();
});

test('a failed write records nothing and notifies no one', () => {
  const db = openNodeDriver(tempFile('user.db'));
  prepareUserDb(db);
  const ctx = context(db);
  let notified = 0;
  ctx.feed.subscribe(() => notified++);
  const saved = createSavedItemsRepository(ctx);
  assert.throws(() =>
    saved.add({
      kind: 'note' as never,
      translation: 'TSTA',
      book: 'GEN',
      chapter: 1,
      verseStart: 1,
      verseEnd: 1,
      color: null,
      textSnapshot: 'x',
    }),
  );
  assert.equal(changeLogCount(db), 0);
  assert.equal(notified, 0);
  db.close();
});

test('Delete everything leaves no deleted text in the file (DATA-007)', () => {
  const file = tempFile('user.db');
  const db = openNodeDriver(file);
  prepareUserDb(db);
  const marker = 'JAMBO-DELETE-MARKER-7f3c';
  const saved = createSavedItemsRepository(context(db));
  for (let i = 0; i < 50; i++) {
    saved.add({
      kind: 'bookmark',
      translation: 'TSTA',
      book: 'PSA',
      chapter: 23,
      verseStart: 1,
      verseEnd: 1,
      color: null,
      textSnapshot: `${marker} ${i}`,
    });
  }
  deleteEverything(db);
  db.close();
  for (const f of [file, `${file}-wal`]) {
    if (!fs.existsSync(f)) continue;
    assert.equal(
      fs.readFileSync(f).includes(marker),
      false,
      `${path.basename(f)} still holds deleted text`,
    );
  }
});

test('the pre-upgrade backup is a complete, readable copy (ARCH-009)', () => {
  const file = tempFile('user.db');
  const db = openNodeDriver(file);
  prepareUserDb(db);
  createSettingsRepository(context(db)).set('theme', 'dark');
  const target = path.join(path.dirname(file), upgradeBackupName(1));
  backupInto(db, target);
  db.close();
  assert.equal(path.basename(target), 'user.db.before-v2.bak');
  const copy = openNodeDriver(target, { readOnly: true });
  assert.equal(userVersion(copy), USER_DB_MIGRATIONS.length);
  const theme = copy.get<{ value: string }>("SELECT value FROM settings WHERE key='theme'");
  assert.equal(theme?.value, 'dark');
  assert.equal(copy.get<{ quick_check: string }>('PRAGMA quick_check')?.quick_check, 'ok');
  copy.close();
});

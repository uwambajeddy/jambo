// Child process for the kill tests. The parent terminates it at a random moment
// (TerminateProcess on Windows, SIGKILL elsewhere), which is the desktop stand-in for an Android force stop.
import fs from 'node:fs';
import { openUserDb, migrate, saveItem, USER_MIGRATIONS, sha256File } from './lib.mjs';

const [, , mode, file, a, b] = process.argv;
const ack = (s) => fs.writeSync(1, s + '\n');

if (mode === 'save') {
  // Saves bookmarks one transaction at a time; acknowledges each only after COMMIT returned.
  const db = openUserDb(file);
  migrate(db, file, USER_MIGRATIONS, { backup: false });
  ack('ready');
  for (let i = 0; ; i++) {
    const id = `${process.pid}-${i}`;
    saveItem(db, { id, kind: 'highlight', translation: 'TSTA', book: 'JHN', chapter: 3, verseStart: 16, verseEnd: 16, color: 'lav', text: 'synthetic snapshot ' + i });
    ack('ok ' + id);
  }
}

if (mode === 'migrate') {
  // A long migration that is killed part-way: it must leave the previous version intact.
  const db = openUserDb(file);
  db.exec('BEGIN IMMEDIATE');
  db.exec('CREATE TABLE plan_progress(id TEXT PRIMARY KEY, day INTEGER, body TEXT)');
  ack('began');
  const ins = db.prepare('INSERT INTO plan_progress VALUES(?,?,?)');
  for (let i = 0; i < 5_000_000; i++) ins.run('p' + i, i, 'x'.repeat(40));
  db.exec(`PRAGMA user_version=${USER_MIGRATIONS.length + 1}`);
  db.exec('COMMIT');
  ack('committed');
}

if (mode === 'swap') {
  // OFF-005 update: write the new pack beside the old one, verify it, then rename over the old one.
  const [bundled, expected] = [a, b];
  const tmp = file + '.new';
  ack('start');
  const src = fs.readFileSync(bundled), fd = fs.openSync(tmp, 'w');
  for (let o = 0; o < src.length; o += 262144) fs.writeSync(fd, src, o, Math.min(262144, src.length - o));
  fs.fsyncSync(fd); fs.closeSync(fd);
  ack('copied');
  if (sha256File(tmp) !== expected) { ack('bad'); process.exit(2); }
  ack('verified');
  fs.renameSync(tmp, file);
  ack('swapped');
}

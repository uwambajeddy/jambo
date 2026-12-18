// user.db migrations (blueprint Section 3). Forward-only: never edit a shipped migration; add one.
// Version N is MIGRATIONS[N - 1]. Every table carries created_at/updated_at and, where items can be
// removed by the user, deleted_at for soft deletes.

export const USER_DB_MIGRATIONS: readonly string[] = [
  // v1 (P0)
  `CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL) WITHOUT ROWID;
   CREATE TABLE reading_position(id INTEGER PRIMARY KEY CHECK(id=1), translation TEXT NOT NULL, book TEXT NOT NULL,
     chapter INTEGER NOT NULL, verse INTEGER NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('chapter','verse')),
     offset_frac REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL);
   CREATE TABLE saved_items(id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('bookmark','highlight')),
     translation TEXT NOT NULL, book TEXT NOT NULL, chapter INTEGER NOT NULL, verse_start INTEGER NOT NULL,
     verse_end INTEGER NOT NULL, color TEXT, text_snapshot TEXT NOT NULL,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE INDEX saved_by_ref ON saved_items(book, chapter, verse_start) WHERE deleted_at IS NULL;
   CREATE TABLE reading_sessions(id TEXT PRIMARY KEY, started_at TEXT NOT NULL, ended_at TEXT NOT NULL,
     local_date TEXT NOT NULL, active_seconds INTEGER NOT NULL, translation TEXT NOT NULL, mode TEXT NOT NULL,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE TABLE session_chapters(session_id TEXT NOT NULL REFERENCES reading_sessions(id) ON DELETE CASCADE,
     book TEXT NOT NULL, chapter INTEGER NOT NULL, PRIMARY KEY(session_id, book, chapter)) WITHOUT ROWID;
   CREATE TABLE daily_totals(local_date TEXT PRIMARY KEY, active_seconds INTEGER NOT NULL, chapters_completed INTEGER NOT NULL,
     goal_kind TEXT, goal_target INTEGER, goal_met INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL) WITHOUT ROWID;
   CREATE TABLE chapter_completions(id TEXT PRIMARY KEY, book TEXT NOT NULL, chapter INTEGER NOT NULL,
     local_date TEXT NOT NULL, translation TEXT NOT NULL, method TEXT NOT NULL CHECK(method IN ('read','marked')),
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE INDEX completions_by_ch ON chapter_completions(book, chapter) WHERE deleted_at IS NULL;
   CREATE TABLE goals(id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('minutes','chapters')), target INTEGER NOT NULL,
     active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE TABLE reminders(id TEXT PRIMARY KEY, minute_of_day INTEGER NOT NULL, days_mask INTEGER NOT NULL DEFAULT 127,
     enabled INTEGER NOT NULL, os_notification_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
   CREATE TABLE recent_searches(id TEXT PRIMARY KEY, query TEXT NOT NULL, searched_at TEXT NOT NULL);
   CREATE TABLE change_log(seq INTEGER PRIMARY KEY AUTOINCREMENT, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
     op TEXT NOT NULL CHECK(op IN ('insert','update','delete')), at TEXT NOT NULL);`,
];

/** Every table "Delete everything" empties, children before parents. */
export const USER_DB_TABLES = [
  'session_chapters',
  'reading_sessions',
  'daily_totals',
  'chapter_completions',
  'saved_items',
  'goals',
  'reminders',
  'recent_searches',
  'reading_position',
  'change_log',
  'settings',
] as const;

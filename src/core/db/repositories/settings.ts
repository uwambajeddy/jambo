import { writeWithLog, type RepoContext } from './context.ts';

/** Known settings keys; values are stored as text. */
export type SettingKey = 'theme' | 'translation' | 'reader_mode';

const ENTITY = 'settings';

export function createSettingsRepository(ctx: RepoContext) {
  return {
    get(key: SettingKey): string | undefined {
      return ctx.db.get<{ value: string }>('SELECT value FROM settings WHERE key=?', [key])?.value;
    },

    set(key: SettingKey, value: string): void {
      writeWithLog(ctx, (at) => {
        const existed = ctx.db.get('SELECT 1 FROM settings WHERE key=?', [key]) !== undefined;
        ctx.db.run(
          `INSERT INTO settings(key, value, updated_at) VALUES(?,?,?)
           ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`,
          [key, value, at],
        );
        return {
          result: undefined,
          changes: [{ entity: ENTITY, entityId: key, op: existed ? 'update' : 'insert' }],
        };
      });
    },
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;

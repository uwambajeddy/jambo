import type { SqlDriver } from './driver.ts';

export type ChangeOp = 'insert' | 'update' | 'delete';

export interface Change {
  readonly entity: string;
  readonly entityId: string;
  readonly op: ChangeOp;
  readonly at: string;
}

export type ChangeListener = (changes: readonly Change[]) => void;

/** Appends one change_log row. Call inside the same transaction as the write it records. */
export function recordChange(db: SqlDriver, change: Change): void {
  db.run('INSERT INTO change_log(entity, entity_id, op, at) VALUES(?,?,?,?)', [
    change.entity,
    change.entityId,
    change.op,
    change.at,
  ]);
}

/** In-memory notifications, sent only after a write has committed. */
export class ChangeFeed {
  private readonly listeners = new Set<ChangeListener>();

  subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  publish(changes: readonly Change[]): void {
    for (const listener of this.listeners) listener(changes);
  }
}

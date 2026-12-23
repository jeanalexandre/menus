import { openDB } from 'idb';
import type { List } from './shopping';

export type CheckKind = 'stock' | 'taken';

/** A check made on this device, waiting to be sent. */
export interface PendingCheck {
  weekStart: string;
  ingredientId: number;
  kind: CheckKind;
  checked: boolean;
  /** Moment of the gesture, ms: the server keeps the latest check of each item. */
  at: number;
}

export type QueuedCheck = PendingCheck & { id: number };

const open = () =>
  openDB('menus-shopping', 1, {
    upgrade(db) {
      // The last list read for each week, with this device's checks applied.
      db.createObjectStore('lists', { keyPath: 'weekStart' });
      // Checks not yet sent, in order of the gestures.
      db.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
    },
  });

export async function saveList(list: List): Promise<void> {
  const db = await open();
  await db.put('lists', list);
  db.close();
}

export async function getList(weekStart: string): Promise<List | null> {
  const db = await open();
  const list = (await db.get('lists', weekStart)) as List | undefined;
  db.close();
  return list ?? null;
}

export async function enqueueCheck(check: PendingCheck): Promise<void> {
  const db = await open();
  await db.add('queue', check);
  db.close();
}

export async function pendingChecks(): Promise<QueuedCheck[]> {
  const db = await open();
  const queued = (await db.getAll('queue')) as QueuedCheck[];
  db.close();
  return queued;
}

export async function dropChecks(ids: number[]): Promise<void> {
  const db = await open();
  const tx = db.transaction('queue', 'readwrite');
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
  db.close();
}

import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { dropChecks, enqueueCheck, getList, pendingChecks, saveList } from './offline-store';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('offline store', () => {
  it('keeps a list by week and returns null for an unknown week', async () => {
    await saveList({ weekStart: '2026-12-28', items: [] });
    expect(await getList('2026-12-28')).toEqual({ weekStart: '2026-12-28', items: [] });
    expect(await getList('2027-01-04')).toBeNull();
  });

  it('queues checks in order and drops the ones that were sent', async () => {
    const check = (ingredientId: number) => ({
      weekStart: '2026-12-28',
      ingredientId,
      kind: 'stock' as const,
      checked: true,
      at: ingredientId,
    });
    await enqueueCheck(check(1));
    await enqueueCheck(check(2));
    const queued = await pendingChecks();
    expect(queued.map((c) => c.ingredientId)).toEqual([1, 2]);
    await dropChecks([queued[0].id]);
    expect((await pendingChecks()).map((c) => c.ingredientId)).toEqual([2]);
  });
});

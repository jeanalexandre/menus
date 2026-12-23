import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, PUT: put } }));

import { getList, pendingChecks } from './offline-store';
import {
  applyCheck,
  checkItem,
  counts,
  flushChecks,
  formatAmounts,
  groupByAisle,
  openList,
  type Item,
  type List,
} from './shopping';

const WEEK = '2026-12-28';

const item = (id: number, aisle: string, patch: Partial<Item> = {}): Item =>
  ({
    ingredientId: id,
    name: `Ing ${id}`,
    aisle,
    hasPhoto: false,
    amounts: [{ quantity: 1, unit: 'piece' }],
    recipes: ['Soupe'],
    inStock: false,
    stockAt: null,
    taken: false,
    takenAt: null,
    ...patch,
  }) as Item;

const list = (...items: Item[]): List => ({ weekStart: WEEK, items });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  get.mockReset();
  put.mockReset();
});

describe('formatAmounts', () => {
  it('writes quantities with their unit, in the plural from two', () => {
    expect(formatAmounts([{ quantity: 600, unit: 'g' }])).toBe('600 g');
    expect(formatAmounts([{ quantity: 1.5, unit: 'kg' }])).toBe('1,5 kg');
    expect(formatAmounts([{ quantity: 2, unit: 'piece' }])).toBe('2 pièces');
    expect(formatAmounts([{ quantity: 1, unit: 'can' }])).toBe('1 boîte');
  });

  it('sets incompatible units side by side', () => {
    expect(
      formatAmounts([
        { quantity: 2, unit: 'piece' },
        { quantity: 300, unit: 'g' },
      ]),
    ).toBe('2 pièces + 300 g');
  });
});

describe('counts', () => {
  it('tells how many are in stock, to buy and taken', () => {
    const l = list(
      item(1, 'produce', { inStock: true }),
      item(2, 'produce', { taken: true }),
      item(3, 'dairy'),
      item(4, 'dairy', { inStock: true, taken: true }),
    );
    expect(counts(l.items)).toEqual({ inStock: 2, toBuy: 2, taken: 1 });
  });
});

describe('groupByAisle', () => {
  const items = [
    item(1, 'dairy'),
    item(2, 'produce', { taken: true }),
    item(3, 'produce'),
    item(4, 'produce', { inStock: true }),
  ];

  it('groups by aisle in the order of the shop, keeping the order of the menu', () => {
    const groups = groupByAisle(items, 'stock');
    expect(groups.map((g) => g.aisle)).toEqual(['produce', 'dairy']);
    expect(groups[0].items.map((i) => i.ingredientId)).toEqual([2, 3, 4]);
  });

  it('at the shop: only what is to buy, what is taken goes to the bottom of its aisle', () => {
    const [produce] = groupByAisle(items, 'store');
    expect(produce.items.map((i) => i.ingredientId)).toEqual([3, 2]);
    expect(produce).toMatchObject({ done: 1, total: 2 });
  });
});

describe('applyCheck', () => {
  it('sets one check of one item, without touching the rest', () => {
    const l = list(item(1, 'produce'), item(2, 'produce'));
    const next = applyCheck(l, 1, 'stock', true, 50);
    expect(next.items[0]).toMatchObject({ inStock: true, stockAt: 50, taken: false });
    expect(next.items[1]).toEqual(l.items[1]);
    expect(l.items[0].inStock).toBe(false);
  });
});

describe('openList', () => {
  it('fetches the list and keeps a copy on the device', async () => {
    put.mockResolvedValue({ response: { ok: true } });
    get.mockResolvedValue({ data: list(item(1, 'produce')) });
    const opened = await openList(WEEK);
    expect(opened.offline).toBe(false);
    expect(opened.list?.items).toHaveLength(1);
    expect((await getList(WEEK))?.items).toHaveLength(1);
  });

  it('serves the copy when the network fails, and says so', async () => {
    get.mockResolvedValueOnce({ data: list(item(1, 'produce')) });
    await openList(WEEK);
    get.mockRejectedValue(new TypeError('Failed to fetch'));
    const opened = await openList(WEEK);
    expect(opened.offline).toBe(true);
    expect(opened.list?.items).toHaveLength(1);
  });

  it('has nothing to show when the network fails and the week was never opened', async () => {
    get.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await openList(WEEK)).toEqual({ list: null, offline: true });
  });

  it('sends the checks made offline before reading, so they are not lost', async () => {
    get.mockResolvedValueOnce({ data: list(item(1, 'produce')) });
    await openList(WEEK);
    put.mockRejectedValue(new TypeError('Failed to fetch'));
    await checkItem(list(item(1, 'produce')), 1, 'taken', true);
    put.mockResolvedValue({ response: { ok: true } });
    get.mockResolvedValue({ data: list(item(1, 'produce', { taken: true })) });
    await openList(WEEK);
    expect(put).toHaveBeenLastCalledWith(
      '/api/shopping-lists/{weekStart}/checks',
      expect.objectContaining({
        params: { path: { weekStart: WEEK } },
        body: {
          checks: [expect.objectContaining({ ingredientId: 1, kind: 'taken', checked: true })],
        },
      }),
    );
    expect(await pendingChecks()).toEqual([]);
  });
});

describe('checkItem', () => {
  it('updates the copy on the device at once and queues the check when offline', async () => {
    put.mockRejectedValue(new TypeError('Failed to fetch'));
    const next = await checkItem(list(item(1, 'produce')), 1, 'stock', true);
    expect(next.items[0].inStock).toBe(true);
    expect((await getList(WEEK))?.items[0].inStock).toBe(true);
    const queue = await pendingChecks();
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({
      weekStart: WEEK,
      ingredientId: 1,
      kind: 'stock',
      checked: true,
    });
  });

  it('empties the queue when the network answers', async () => {
    put.mockResolvedValue({ response: { ok: true } });
    await checkItem(list(item(1, 'produce')), 1, 'stock', true);
    await flushChecks(); // waits for the send that checkItem started
    expect(await pendingChecks()).toEqual([]);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('keeps the queue when the server refuses', async () => {
    put.mockResolvedValue({ response: { ok: false, status: 500 } });
    await checkItem(list(item(1, 'produce')), 1, 'stock', true);
    expect(await pendingChecks()).toHaveLength(1);
  });

  it('sends a check and its undo in order, with the moment of each', async () => {
    put.mockRejectedValue(new TypeError('Failed to fetch'));
    let l = list(item(1, 'produce'));
    l = await checkItem(l, 1, 'taken', true);
    await checkItem(l, 1, 'taken', false);
    put.mockResolvedValue({ response: { ok: true } });
    expect(await flushChecks()).toBe(true);
    const checks = put.mock.lastCall![1].body.checks;
    expect(checks.map((c: { checked: boolean }) => c.checked)).toEqual([true, false]);
    expect(checks[0].at).toBeLessThanOrEqual(checks[1].at);
  });
});

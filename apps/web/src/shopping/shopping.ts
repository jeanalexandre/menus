import { AISLES, formatQuantity, type Aisle } from '@menus/shared';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { unitLabel } from '../recipes/labels';
import {
  dropChecks,
  enqueueCheck,
  getList,
  pendingChecks,
  saveList,
  type CheckKind,
} from './offline-store';

export type List = components['schemas']['ShoppingListDto'];
export type Item = components['schemas']['ShoppingItemDto'];
export type Step = 'stock' | 'store';

/** "2 pièces + 300 g": amounts of incompatible units are set side by side. */
export function formatAmounts(amounts: Item['amounts']): string {
  return amounts
    .map(({ quantity, unit }) => `${formatQuantity(quantity)} ${unitLabel(unit, quantity)}`)
    .join(' + ');
}

export function counts(items: Item[]): { inStock: number; toBuy: number; taken: number } {
  const toBuy = items.filter((i) => !i.inStock);
  return {
    inStock: items.length - toBuy.length,
    toBuy: toBuy.length,
    taken: toBuy.filter((i) => i.taken).length,
  };
}

export interface AisleGroup {
  aisle: Aisle;
  items: Item[];
  /** Items taken, among those to buy. */
  done: number;
  total: number;
}

/** Items by aisle, in the order of the shop. At the shop: only what is to buy, taken ones last. */
export function groupByAisle(items: Item[], step: Step): AisleGroup[] {
  return AISLES.flatMap((aisle) => {
    const inAisle = items.filter((i) => i.aisle === aisle);
    const shown = step === 'stock' ? inAisle : inAisle.filter((i) => !i.inStock);
    if (shown.length === 0) return [];
    const ordered =
      step === 'stock'
        ? shown
        : [...shown.filter((i) => !i.taken), ...shown.filter((i) => i.taken)];
    return [
      { aisle, items: ordered, done: shown.filter((i) => i.taken).length, total: shown.length },
    ];
  });
}

/** The list with one check set, as the device sees it before the server has heard of it. */
export function applyCheck(
  list: List,
  ingredientId: number,
  kind: CheckKind,
  checked: boolean,
  at: number,
): List {
  return {
    ...list,
    items: list.items.map((item) => {
      if (item.ingredientId !== ingredientId) return item;
      return kind === 'stock'
        ? { ...item, inStock: checked, stockAt: at }
        : { ...item, taken: checked, takenAt: at };
    }),
  };
}

let sending: Promise<boolean> = Promise.resolve(true);

/** Sends the queued checks, week by week. True when the queue is empty afterwards. */
export function flushChecks(): Promise<boolean> {
  sending = sending.then(send, send);
  return sending;
}

async function send(): Promise<boolean> {
  try {
    const queued = await pendingChecks();
    for (const weekStart of new Set(queued.map((c) => c.weekStart))) {
      const mine = queued.filter((c) => c.weekStart === weekStart);
      const { response } = await api.PUT('/api/shopping-lists/{weekStart}/checks', {
        params: { path: { weekStart } },
        body: {
          checks: mine.map(({ ingredientId, kind, checked, at }) => ({
            ingredientId,
            kind,
            checked,
            at,
          })),
        },
      });
      if (!response.ok) return false;
      await dropChecks(mine.map((c) => c.id));
    }
    return true;
  } catch {
    return false;
  }
}

export interface OpenedList {
  list: List | null;
  /** True when the server could not be reached: the list is the copy kept on this device. */
  offline: boolean;
}

/** Sends what this device checked, then reads the list; falls back on the copy of the device. */
export async function openList(weekStart: string): Promise<OpenedList> {
  if (await flushChecks()) {
    try {
      const { data } = await api.GET('/api/shopping-lists/{weekStart}', {
        params: { path: { weekStart } },
      });
      if (data) {
        await saveList(data);
        return { list: data, offline: false };
      }
    } catch {
      // unreachable: the copy below
    }
  }
  return { list: await getList(weekStart), offline: true };
}

/** Records a check on the device at once, then tries to send it; the list returned shows it. */
export async function checkItem(
  list: List,
  ingredientId: number,
  kind: CheckKind,
  checked: boolean,
): Promise<List> {
  const at = Date.now();
  const next = applyCheck(list, ingredientId, kind, checked, at);
  await saveList(next);
  await enqueueCheck({ weekStart: list.weekStart, ingredientId, kind, checked, at });
  void flushChecks();
  return next;
}

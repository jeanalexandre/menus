import 'fake-indexeddb/auto';
import { flushPromises, mount } from '@vue/test-utils';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const get = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, PUT: put } }));

const settle = async () => {
  // IndexedDB answers on timers: give it time as well as the microtasks.
  await new Promise((resolve) => setTimeout(resolve, 100));
  await flushPromises();
};

import ShoppingList from './ShoppingList.vue';

type Item = Record<string, unknown>;
const item = (id: number, name: string, aisle: string, patch: Item = {}): Item => ({
  ingredientId: id,
  name,
  aisle,
  hasPhoto: false,
  amounts: [{ quantity: 600, unit: 'g' }],
  recipes: ['Quiche'],
  inStock: false,
  stockAt: null,
  taken: false,
  takenAt: null,
  ...patch,
});
const WEEK = '2026-12-28';
const leek = () => item(1, 'Poireau', 'produce');
const onion = () => item(2, 'Oignon', 'produce', { amounts: [{ quantity: 5, unit: 'piece' }] });
const beef = () => item(3, 'Bœuf haché', 'butcher', { recipes: ['Chili', 'Burger'] });

let server: { weekStart: string; items: Item[] };
let online: boolean;

async function mountList(items: Item[] = [leek(), onion(), beef()]) {
  server = { weekStart: WEEK, items };
  online = true;
  get.mockImplementation(
    async (_path: string, options: { params: { path: { weekStart: string } } }) => {
      if (!online) throw new TypeError('Failed to fetch');
      return { data: { ...server, weekStart: options.params.path.weekStart } };
    },
  );
  put.mockImplementation(async () => {
    if (!online) throw new TypeError('Failed to fetch');
    return { response: { ok: true } };
  });
  return open();
}

async function open() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push('/courses');
  await router.isReady();
  const wrapper = mount(ShoppingList, { global: { plugins: [router] } });
  await settle();
  return wrapper;
}

type W = Awaited<ReturnType<typeof open>>;
const row = (w: W, id: number) => w.get(`[data-testid="item-${id}"]`);
const rows = (w: W) => w.findAll('[data-testid^="item-"]').map((r) => r.attributes('data-testid'));
const toggle = async (w: W, id: number) => {
  await row(w, id).trigger('click');
  await settle();
};
const tab = (w: W, name: RegExp) => w.findAll('[role="tab"]').find((t) => name.test(t.text()))!;
const goToStore = async (w: W) => {
  await tab(w, /Au magasin/).trigger('click');
  await settle();
};

describe('ShoppingList', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-30T10:00:00'));
    get.mockReset();
    put.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('asks for the list of the current week and shows its dates', async () => {
    const w = await mountList();
    expect(get).toHaveBeenCalledWith(
      '/api/shopping-lists/{weekStart}',
      expect.objectContaining({ params: { path: { weekStart: WEEK } } }),
    );
    expect(w.text()).toContain('28 déc. – 3 janv.');
  });

  describe('step "J’ai déjà"', () => {
    it('groups the items by aisle with quantity and the recipes they come from', async () => {
      const w = await mountList();
      const aisles = w.findAll('[data-testid="aisle"]').map((a) => a.text());
      expect(aisles[0]).toContain('Fruits et légumes');
      expect(aisles[1]).toContain('Boucherie');
      expect(row(w, 1).text()).toContain('Poireau');
      expect(row(w, 1).text()).toContain('600 g');
      expect(row(w, 1).text()).toContain('Quiche');
      expect(row(w, 2).text()).toContain('5 pièces');
      expect(row(w, 3).text()).toContain('Chili, Burger');
      expect(
        w.find('[data-testid="item-1"] [data-pictogram], [data-testid="item-1"] img').exists(),
      ).toBe(true);
    });

    it('marks an item "en stock" when checked, and unmarks it, with a counter', async () => {
      const w = await mountList();
      expect(w.get('[data-testid="counter"]').text()).toBe('0 en stock · 3 à acheter');
      await toggle(w, 1);
      expect(row(w, 1).attributes('aria-checked')).toBe('true');
      expect(row(w, 1).text()).toContain('en stock');
      expect(w.get('[data-testid="counter"]').text()).toBe('1 en stock · 2 à acheter');
      await toggle(w, 1);
      expect(row(w, 1).attributes('aria-checked')).toBe('false');
      expect(w.get('[data-testid="counter"]').text()).toBe('0 en stock · 3 à acheter');
    });

    it('sends the check to the server', async () => {
      const w = await mountList();
      await toggle(w, 2);
      expect(put).toHaveBeenCalledWith(
        '/api/shopping-lists/{weekStart}/checks',
        expect.objectContaining({
          body: {
            checks: [expect.objectContaining({ ingredientId: 2, kind: 'stock', checked: true })],
          },
        }),
      );
    });

    it('has boxes of 26 px in rows of at least 44 px', async () => {
      const w = await mountList();
      expect(row(w, 1).classes()).toContain('min-h-target');
      expect(row(w, 1).get('[data-testid="box"]').classes()).toContain('size-check');
    });
  });

  describe('step "Au magasin"', () => {
    it('lists only what is to buy, by aisle', async () => {
      const w = await mountList(
        [leek(), onion(), beef()].map((i, n) => (n === 0 ? { ...i, inStock: true } : i)),
      );
      await goToStore(w);
      expect(rows(w)).toEqual(['item-2', 'item-3']);
      expect(w.get('[data-testid="progress"]').text()).toContain('0 pris sur 2');
    });

    it('strikes an item taken, moves it to the bottom of its aisle, and counts it', async () => {
      const w = await mountList();
      await goToStore(w);
      expect(rows(w)).toEqual(['item-1', 'item-2', 'item-3']);
      await toggle(w, 1);
      expect(rows(w)).toEqual(['item-2', 'item-1', 'item-3']);
      expect(row(w, 1).attributes('aria-checked')).toBe('true');
      expect(row(w, 1).get('[data-testid="name"]').classes()).toContain('line-through');
      expect(w.get('[data-testid="progress"]').text()).toContain('1 pris sur 3');
      await toggle(w, 1);
      expect(rows(w)).toEqual(['item-1', 'item-2', 'item-3']);
      expect(w.get('[data-testid="progress"]').text()).toContain('0 pris sur 3');
    });

    it('says the shopping is done when everything is taken, with two ways out', async () => {
      const w = await mountList([leek(), { ...onion(), inStock: true }]);
      await goToStore(w);
      await toggle(w, 1);
      expect(w.text()).toContain('Courses terminées');
      expect(w.text()).toContain('1 article pris, 1 déjà en stock.');
      expect(w.find('[data-testid^="item-"]').exists()).toBe(false);
      const menu = w.findAll('a').find((a) => a.text() === 'Voir le menu')!;
      expect(menu.attributes('href')).toBe('/menu');
      await w
        .findAll('button')
        .find((b) => b.text() === 'Revoir la liste')!
        .trigger('click');
      expect(rows(w)).toContain('item-1');
      expect(w.text()).not.toContain('Courses terminées');
    });
  });

  it('keeps the checks of the items still there when the menu changes', async () => {
    const w = await mountList();
    await toggle(w, 1);
    server.items = [{ ...leek(), inStock: true, stockAt: 1 }, beef()]; // menu changed: onion gone
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(rows(w)).toEqual(['item-1', 'item-3']);
    expect(row(w, 1).attributes('aria-checked')).toBe('true');
  });

  it('says so, with one action, when the week has no menu', async () => {
    const w = await mountList([]);
    expect(w.text()).toContain('Pas de liste cette semaine');
    const link = w.findAll('a').find((a) => a.text() === 'Préparer le menu')!;
    expect(link.attributes('href')).toBe('/menu');
    expect(w.find('[role="tablist"]').exists()).toBe(false);
  });

  it('moves between weeks', async () => {
    const w = await mountList();
    await w.get('[aria-label="Semaine suivante"]').trigger('click');
    await settle();
    expect(get).toHaveBeenLastCalledWith(
      '/api/shopping-lists/{weekStart}',
      expect.objectContaining({ params: { path: { weekStart: '2027-01-04' } } }),
    );
    expect(w.text()).toContain('4 janv. – 10 janv.');
  });

  describe('offline', () => {
    it('shows no banner online', async () => {
      const w = await mountList();
      expect(w.find('[data-testid="offline"]').exists()).toBe(false);
    });

    it('opens the copy of the device with a banner, and the checks still work', async () => {
      await mountList();
      online = false;
      const w = await open();
      expect(w.get('[data-testid="offline"]').text()).toContain('Hors connexion');
      expect(rows(w)).toEqual(['item-1', 'item-2', 'item-3']);
      await toggle(w, 3);
      expect(row(w, 3).attributes('aria-checked')).toBe('true');
      // closed and reopened, still offline: the check is there
      const again = await open();
      expect(row(again, 3).attributes('aria-checked')).toBe('true');
      expect(again.find('[data-testid="offline"]').exists()).toBe(true);
    });

    it('sends the checks made offline when the network is back, without any action', async () => {
      const w = await mountList();
      online = false;
      await toggle(w, 3);
      put.mockClear();
      online = true;
      window.dispatchEvent(new Event('online'));
      await settle();
      expect(put).toHaveBeenCalledWith(
        '/api/shopping-lists/{weekStart}/checks',
        expect.objectContaining({
          body: {
            checks: [expect.objectContaining({ ingredientId: 3, kind: 'stock', checked: true })],
          },
        }),
      );
      expect(w.find('[data-testid="offline"]').exists()).toBe(false);
    });

    it('opens on the week last seen, so that a copy is found offline', async () => {
      const w = await mountList();
      await w.get('[aria-label="Semaine suivante"]').trigger('click');
      await settle();
      online = false;
      const again = await open();
      expect(again.text()).toContain('4 janv. – 10 janv.');
      expect(again.find('[data-testid="offline"]').exists()).toBe(true);
    });

    it('says what to do when the week was never opened on this device', async () => {
      online = false;
      get.mockRejectedValue(new TypeError('Failed to fetch'));
      const w = await open();
      expect(w.get('[role="alert"]').text()).toContain('Réessayez');
    });
  });

  it('shows the checks made on another device when the app comes back to the front', async () => {
    const w = await mountList();
    server.items = [leek(), { ...onion(), inStock: true, stockAt: 5 }, beef()];
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(row(w, 2).attributes('aria-checked')).toBe('true');
  });
});

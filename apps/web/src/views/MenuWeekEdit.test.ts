import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const get = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const del = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, PUT: put, POST: post, DELETE: del } }));

import MenuWeek from './MenuWeek.vue';

const WEEK = '2026-12-28';
const MEALS = ['lunch', 'dinner'] as const;

interface Dish {
  id: number;
  name: string;
  protein: string;
  starch: string;
  quick: boolean;
  freezable: boolean;
  hasPhoto: boolean;
}
const dish = (id: number, name: string, protein: string, starch: string, flags = ''): Dish => ({
  id,
  name,
  protein,
  starch,
  quick: flags.includes('q'),
  freezable: flags.includes('f'),
  hasPhoto: false,
});

const chicken = dish(1, 'Poulet basquaise', 'chicken', 'rice', 'qf');
const fish = dish(2, 'Saumon vapeur', 'fish', 'potatoes', 'q');
const lentils = dish(3, 'Dahl de lentilles', 'vegetarian', 'legumes', 'qf');
const chili = dish(4, 'Chili', 'pork', 'bread-dough', 'f');
const lasagna = dish(5, 'Lasagnes', 'beef', 'pasta');
const curry = dish(6, 'Curry de poulet', 'chicken', 'rice');
const book = [chicken, fish, lentils, chili, lasagna, curry];

type Cell = { recipe: Dish; servings?: number } | null | 'off';

/** Pairs are derived from the recipes, like the server does. */
function withParts(cells: Cell[]) {
  const open = new Map<number, number>();
  const parts: (1 | 2 | null)[] = cells.map(() => null);
  cells.forEach((cell, i) => {
    if (!cell || cell === 'off') return;
    const first = open.get(cell.recipe.id);
    if (first === undefined) return void open.set(cell.recipe.id, i);
    parts[first] = 1;
    parts[i] = 2;
    open.delete(cell.recipe.id);
  });
  return parts;
}

function week(cells: Cell[]) {
  const parts = withParts(cells);
  return {
    weekStart: WEEK,
    dishCount: book.length,
    preferences: { minQuick: 2, minFreezable: 2 },
    extras: [],
    slots: Array.from({ length: 14 }, (_, i) => {
      const cell = cells[i] ?? null;
      const on = cell !== 'off';
      return {
        day: Math.floor(i / 2),
        meal: MEALS[i % 2],
        active: on,
        recipe: cell && on ? cell.recipe : null,
        servings: cell && on ? (cell.servings ?? 2) : null,
        part: parts[i],
      };
    }),
  };
}

// Mon: lentils, chicken · Tue: chicken, lentils · Wed: fish, fish · Thu: Dinner is empty · rest off
const cells = (): Cell[] => [
  { recipe: lentils },
  { recipe: chicken },
  { recipe: chicken },
  { recipe: lentils },
  { recipe: fish },
  { recipe: fish },
  { recipe: chili },
  null,
  ...Array.from({ length: 6 }, () => 'off' as const),
];

const mounted: VueWrapper[] = [];

async function mountMenu(initial = week(cells())) {
  get.mockImplementation(async (path: string) => {
    if (path === '/api/menu-weeks/{weekStart}') return { data: initial };
    if (path === '/api/recipes') {
      return {
        data: [
          ...book.map((d) => ({ ...d, type: 'dish', servings: 4 })),
          { id: 20, name: 'Brownie', type: 'pastry', servings: 8, quick: false, freezable: false },
        ],
      };
    }
    throw new Error(`unexpected GET ${path}`);
  });
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push('/menu');
  await router.isReady();
  const wrapper = mount(MenuWeek, { attachTo: document.body, global: { plugins: [router] } });
  await flushPromises();
  mounted.push(wrapper);
  return wrapper;
}

const slot = (w: VueWrapper, day: number, meal: 'lunch' | 'dinner') =>
  w.get(`[data-testid="slot"][data-day="${day}"][data-meal="${meal}"]`);
const slotText = (w: VueWrapper, day: number, meal: 'lunch' | 'dinner') =>
  slot(w, day, meal).text();
const rules = (w: VueWrapper) => w.get('[data-testid="rules"]').text();
/** A button of the open panel or screen: the cells carry their own Replace and Empty actions. */
const button = (w: VueWrapper, name: string | RegExp) => {
  const scope = w.find('[role="dialog"]');
  const found = (scope.exists() ? scope : w)
    .findAll('button')
    .find((b) => (typeof name === 'string' ? b.text() === name : name.test(b.text())));
  if (!found) throw new Error(`no button ${name}`);
  return found;
};

/** What the server answers for an edit: the same week with the cells changed. */
function answer(next: Cell[]) {
  return { data: week(next) };
}

function pointer(type: string, target: EventTarget, x: number, y: number, pointerType = 'touch') {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      pointerId: 1,
      pointerType,
      isPrimary: true,
    }),
  );
}

/** Drags the handle of `from` onto `onto` (what the finger is over at the end), then lets go. */
async function drag(w: VueWrapper, from: [number, 'lunch' | 'dinner'], onto: Element | null) {
  const handle = slot(w, ...from).get('[data-testid="handle"]').element;
  const at = vi.spyOn(document, 'elementFromPoint').mockReturnValue(onto);
  pointer('pointerdown', handle, 10, 10);
  pointer('pointermove', window, 12, 60);
  await flushPromises();
  pointer('pointermove', window, 14, 120);
  await flushPromises();
  pointer('pointerup', window, 14, 120);
  await flushPromises();
  at.mockRestore();
}

describe('MenuWeek: moving meals', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-30T10:00:00'));
    for (const m of [get, put, post, del]) m.mockReset();
    document.body.innerHTML = '';
    // jsdom has no layout: it does not implement hit testing
    document.elementFromPoint = () => null;
  });
  afterEach(() => {
    // Components listen on window: they must not outlive their test
    mounted.splice(0).forEach((w) => w.unmount());
    vi.useRealTimers();
  });

  describe('dragging by the handle', () => {
    it('swaps two meals dropped on an active slot, saves it and keeps the other meal of the plat', async () => {
      const next = cells();
      [next[0], next[4]] = [next[4], next[0]];
      post.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await drag(w, [0, 'lunch'], slot(w, 2, 'lunch').element);
      expect(post).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/swap', {
        params: { path: { weekStart: WEEK } },
        body: { from: { day: 0, meal: 'lunch' }, to: { day: 2, meal: 'lunch' } },
      });
      expect(slotText(w, 0, 'lunch')).toContain('Saumon vapeur');
      expect(slotText(w, 2, 'lunch')).toContain('Dahl de lentilles');
      expect(slotText(w, 1, 'dinner')).toContain('Dahl de lentilles');
    });

    it('moves the meal onto an empty slot', async () => {
      const next = cells();
      [next[6], next[7]] = [next[7], next[6]];
      post.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await drag(w, [3, 'lunch'], slot(w, 3, 'dinner').element);
      expect(post).toHaveBeenCalledTimes(1);
      expect(slotText(w, 3, 'lunch')).toContain('Créneau vide');
      expect(slotText(w, 3, 'dinner')).toContain('Chili');
    });

    it('cannot drop on a disabled slot', async () => {
      const w = await mountMenu();
      await drag(w, [0, 'lunch'], slot(w, 4, 'lunch').element);
      expect(post).not.toHaveBeenCalled();
      expect(slotText(w, 0, 'lunch')).toContain('Dahl de lentilles');
    });

    it('changes nothing when released elsewhere, or on its own slot', async () => {
      const w = await mountMenu();
      await drag(w, [0, 'lunch'], document.body);
      await drag(w, [0, 'lunch'], null);
      await drag(w, [0, 'lunch'], slot(w, 0, 'lunch').element);
      expect(post).not.toHaveBeenCalled();
    });

    it('shows where the drop would land while dragging', async () => {
      const w = await mountMenu();
      const handle = slot(w, 0, 'lunch').get('[data-testid="handle"]').element;
      const spy = vi.spyOn(document, 'elementFromPoint');
      spy.mockReturnValue(slot(w, 2, 'lunch').element);
      pointer('pointerdown', handle, 10, 10);
      pointer('pointermove', window, 10, 80);
      await flushPromises();
      expect(slot(w, 0, 'lunch').attributes('data-dragging')).toBeDefined();
      expect(slot(w, 2, 'lunch').attributes('data-drop')).toBe('ok');
      spy.mockReturnValue(slot(w, 4, 'lunch').element);
      pointer('pointermove', window, 10, 120);
      await flushPromises();
      expect(slot(w, 2, 'lunch').attributes('data-drop')).toBeUndefined();
      expect(slot(w, 4, 'lunch').attributes('data-drop')).toBe('blocked');
      pointer('pointercancel', window, 10, 120);
      await flushPromises();
      expect(slot(w, 0, 'lunch').attributes('data-dragging')).toBeUndefined();
      spy.mockRestore();
    });

    it('only the handle captures the touch: the rest of the slot still scrolls', async () => {
      const w = await mountMenu();
      expect(slot(w, 0, 'lunch').get('[data-testid="handle"]').classes()).toContain('touch-none');
      expect(slot(w, 0, 'lunch').classes()).not.toContain('touch-none');
      expect(slot(w, 0, 'lunch').find('[data-action="open-slot"]').classes()).not.toContain(
        'touch-none',
      );
    });

    it('has no handle on an empty or disabled slot', async () => {
      const w = await mountMenu();
      expect(slot(w, 3, 'dinner').find('[data-testid="handle"]').exists()).toBe(false);
      expect(slot(w, 4, 'lunch').find('[data-testid="handle"]').exists()).toBe(false);
    });
  });

  describe('the actions of a cell', () => {
    const act = (w: VueWrapper, label: string) =>
      slot(w, 0, 'dinner').get(`[aria-label^="${label}"]`);

    it('changes the servings of the meal without opening the panel', async () => {
      const next = cells();
      next[1] = { recipe: chicken, servings: 3 };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      expect(slot(w, 0, 'dinner').get('[data-testid="slot-servings"]').text()).toBe('2 parts');
      await act(w, 'Plus de parts').trigger('click');
      await flushPromises();
      expect(put.mock.calls[0][1].body).toEqual({ recipeId: 1, servings: 3 });
      expect(slot(w, 0, 'dinner').get('[data-testid="slot-servings"]').text()).toBe('3 parts');
      expect(w.find('[role="dialog"]').exists()).toBe(false);
    });

    it('opens ReplaceMeal for the slot without the panel', async () => {
      const w = await mountMenu();
      await act(w, 'Remplacer').trigger('click');
      await flushPromises();
      expect(w.find('[data-testid="candidate"]').exists()).toBe(true);
      expect(w.get('[role="dialog"]').attributes('aria-label')).toBe('Remplacer');
    });

    it('empties the slot without the panel', async () => {
      const next = cells();
      next[1] = null;
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await act(w, 'Vider').trigger('click');
      await flushPromises();
      expect(put.mock.calls[0][1].body).toEqual({ recipeId: null });
      expect(slotText(w, 0, 'dinner')).toContain('Créneau vide');
    });
  });

  describe('the slot panel', () => {
    it('offers servings, replace, swap, empty and the recipe for a meal', async () => {
      const w = await mountMenu();
      await slot(w, 0, 'dinner').get('[data-action="open-slot"]').trigger('click');
      const panel = w.get('[role="dialog"]');
      expect(panel.text()).toContain('Lundi soir');
      expect(panel.text()).toContain('Poulet basquaise');
      for (const name of ['Remplacer', 'Échanger avec un autre créneau', 'Vider']) {
        expect(button(w, name) ?? null).toBeTruthy();
      }
      expect(w.get('[role="dialog"] a[href="/livre/1"]').text()).toBe('Voir la recette');
    });

    it('changes the servings of this meal only, never below 1', async () => {
      const next = cells();
      next[1] = { recipe: chicken, servings: 3 };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await slot(w, 0, 'dinner').get('[data-action="open-slot"]').trigger('click');
      expect(w.get('[data-testid="panel-servings"]').text()).toBe('2');
      await w.get('[aria-label="Plus de parts"]').trigger('click');
      expect(put).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/slots/{day}/{meal}/meal', {
        params: { path: { weekStart: WEEK, day: 0, meal: 'dinner' } },
        body: { recipeId: 1, servings: 3 },
      });
      await flushPromises();
      expect(w.get('[data-testid="panel-servings"]').text()).toBe('3');
      expect(slotText(w, 1, 'lunch')).toContain('2 parts');
      expect(slotText(w, 0, 'dinner')).toContain('3 parts');

      put.mockClear();
      const one = cells();
      one[1] = { recipe: chicken, servings: 1 };
      put.mockResolvedValue(answer(one));
      await w.get('[aria-label="Moins de parts"]').trigger('click');
      await w.get('[aria-label="Moins de parts"]').trigger('click');
      await flushPromises();
      expect(w.get('[data-testid="panel-servings"]').text()).toBe('1');
      expect(w.get('[aria-label="Moins de parts"]').attributes('disabled')).toBeDefined();
    });

    it('empties the slot and recomputes the banner and the pair markers', async () => {
      const next = cells();
      next[1] = null;
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      expect(slotText(w, 0, 'dinner')).toContain('1/2');
      await slot(w, 0, 'dinner').get('[data-action="open-slot"]').trigger('click');
      await button(w, 'Vider').trigger('click');
      await flushPromises();
      expect(put.mock.calls[0][1].body).toEqual({ recipeId: null });
      expect(slotText(w, 0, 'dinner')).toContain('Créneau vide');
      expect(slotText(w, 1, 'lunch')).not.toMatch(/\d\/2/);
    });

    it('swaps with another slot without dragging, from a list usable by keyboard', async () => {
      const next = cells();
      [next[1], next[4]] = [next[4], next[1]];
      post.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await slot(w, 0, 'dinner').get('[data-action="open-slot"]').trigger('click');
      await button(w, 'Échanger avec un autre créneau').trigger('click');
      const options = w.findAll('[data-testid="swap-target"]');
      expect(options.length).toBeGreaterThan(0);
      // Only active slots are offered, never the slot itself
      expect(options.map((o) => o.text()).join('|')).not.toContain('Lundi soir');
      expect(options.every((o) => o.element.tagName === 'BUTTON')).toBe(true);
      await w.get('[data-testid="swap-target"][data-day="2"][data-meal="lunch"]').trigger('click');
      await flushPromises();
      expect(post).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/swap', {
        params: { path: { weekStart: WEEK } },
        body: { from: { day: 0, meal: 'dinner' }, to: { day: 2, meal: 'lunch' } },
      });
      expect(slotText(w, 0, 'dinner')).toContain('Saumon vapeur');
    });

    it('offers “Choisir” on an empty slot', async () => {
      const w = await mountMenu();
      await slot(w, 3, 'dinner').get('[data-action="open-slot"]').trigger('click');
      expect(button(w, 'Choisir')).toBeTruthy();
      expect(w.get('[role="dialog"]').text()).not.toContain('Vider');
    });
  });

  describe('ReplaceMeal', () => {
    async function openReplace(w: VueWrapper) {
      await slot(w, 0, 'dinner').get('[data-action="open-slot"]').trigger('click');
      await button(w, 'Remplacer').trigger('click');
      await flushPromises();
    }
    const card = (w: VueWrapper) => w.get('[data-testid="candidate"]');
    const counter = (w: VueWrapper) => w.get('[data-testid="counter"]').text();

    it('shows compliant candidates first, then the others with their broken rules', async () => {
      const w = await mountMenu();
      await openReplace(w);
      expect(counter(w)).toContain('Candidat 1 sur 5');
      expect(card(w).text()).toContain('Lasagnes');
      expect(card(w).text()).toContain('Respecte les règles');
      expect(button(w, 'Garder')).toBeTruthy();

      await button(w, 'Suivant').trigger('click');
      expect(counter(w)).toContain('Candidat 2 sur 5');
      expect(counter(w)).toContain('hors règles');
      expect(card(w).text()).toContain('Saumon vapeur');
      expect(card(w).text()).toContain('Enfreint 2 règles');
      expect(card(w).text()).toContain('poisson deux fois');
      expect(button(w, 'Garder quand même')).toBeTruthy();
    });

    it('keeps the candidate: the slot takes the dish, the banner is recomputed, the rest stays', async () => {
      const next = cells();
      next[1] = { recipe: lasagna };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await openReplace(w);
      await button(w, 'Garder').trigger('click');
      await flushPromises();
      expect(put.mock.calls[0][1]).toEqual({
        params: { path: { weekStart: WEEK, day: 0, meal: 'dinner' } },
        body: { recipeId: 5, servings: 2 },
      });
      expect(slotText(w, 0, 'dinner')).toContain('Lasagnes');
      expect(slotText(w, 1, 'lunch')).toContain('Poulet basquaise');
      expect(w.find('[data-testid="candidate"]').exists()).toBe(false);
    });

    it('keeps a rule-breaking candidate, and the banner names the rule at once', async () => {
      let finish: (value: unknown) => void = () => {};
      put.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const w = await mountMenu();
      await openReplace(w);
      await button(w, 'Suivant').trigger('click');
      await button(w, 'Garder quand même').trigger('click');
      await flushPromises();
      // Before the server answered
      expect(slotText(w, 0, 'dinner')).toContain('Saumon vapeur');
      expect(rules(w)).toContain('poisson deux fois');
      const next = cells();
      next[1] = { recipe: fish };
      finish(answer(next));
      await flushPromises();
      expect(rules(w)).toContain('poisson deux fois');
    });

    it('goes on to the next on “Suivant”, with swipes on touch', async () => {
      const w = await mountMenu();
      await openReplace(w);
      const target = card(w).element;
      pointer('pointerdown', target, 200, 300, 'touch');
      pointer('pointermove', window, 120, 300, 'touch');
      await flushPromises();
      pointer('pointerup', window, 60, 300, 'touch');
      await flushPromises();
      expect(counter(w)).toContain('Candidat 2 sur 5');
    });

    it('keeps the candidate on a swipe to the right', async () => {
      const next = cells();
      next[1] = { recipe: lasagna };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await openReplace(w);
      const target = card(w).element;
      pointer('pointerdown', target, 100, 300, 'touch');
      pointer('pointermove', window, 180, 300, 'touch');
      await flushPromises();
      pointer('pointerup', window, 260, 300, 'touch');
      await flushPromises();
      expect(put).toHaveBeenCalledTimes(1);
      expect(slotText(w, 0, 'dinner')).toContain('Lasagnes');
    });

    it('a short drag, or a drag with the mouse, does nothing', async () => {
      const w = await mountMenu();
      await openReplace(w);
      const target = card(w).element;
      pointer('pointerdown', target, 100, 300, 'touch');
      pointer('pointerup', window, 130, 300, 'touch');
      pointer('pointerdown', target, 100, 300, 'mouse');
      pointer('pointermove', window, 300, 300, 'mouse');
      pointer('pointerup', window, 400, 300, 'mouse');
      await flushPromises();
      expect(counter(w)).toContain('Candidat 1 sur 5');
      expect(put).not.toHaveBeenCalled();
    });

    it('uses the arrow keys on a computer: right keeps, left passes', async () => {
      const next = cells();
      next[1] = { recipe: lasagna };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await openReplace(w);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await flushPromises();
      expect(counter(w)).toContain('Candidat 2 sur 5');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await flushPromises();
      expect(counter(w)).toContain('Candidat 3 sur 5');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await flushPromises();
      expect(put).toHaveBeenCalledTimes(1);
      expect(put.mock.calls[0][1].body.recipeId).toBe(3);
    });

    it('says when the stack is used up, keeps the dish, and offers three ways on', async () => {
      const w = await mountMenu();
      await openReplace(w);
      for (let i = 0; i < 5; i++) await button(w, 'Suivant').trigger('click');
      expect(w.text()).toContain('Tous les plats ont défilé');
      expect(w.text()).toContain('5 plats vus');
      expect(w.text()).toContain('Lundi soir garde Poulet basquaise');
      expect(slotText(w, 0, 'dinner')).toContain('Poulet basquaise');
      expect(put).not.toHaveBeenCalled();
      button(w, 'Choisir dans le livre');
      button(w, 'Revenir au menu');
      await button(w, 'Revoir depuis le début').trigger('click');
      expect(counter(w)).toContain('Candidat 1 sur 5');
    });

    it('goes back to the menu without changing anything', async () => {
      const w = await mountMenu();
      await openReplace(w);
      await button(w, /Menu$/).trigger('click');
      expect(w.find('[data-testid="candidate"]').exists()).toBe(false);
      expect(put).not.toHaveBeenCalled();
    });

    it('chooses in the book: two groups, the broken rules named, an out-of-rules dish selectable', async () => {
      const next = cells();
      next[1] = { recipe: curry };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await openReplace(w);
      await button(w, 'Choisir dans le livre').trigger('click');
      const groups = w.findAll('[data-testid="book-group"]');
      expect(groups.map((g) => g.attributes('data-group'))).toEqual(['ok', 'out']);
      expect(groups[0].text()).toContain('Respectent les règles');
      expect(groups[0].text()).toContain('Lasagnes');
      expect(groups[1].text()).toContain('Hors règles');
      expect(groups[1].text()).toContain('Saumon vapeur');
      expect(groups[1].text()).toContain('poisson deux fois');
      expect(w.text()).not.toMatch(/Poulet basquaise\s*Plat/);

      await w.get('[aria-label="Rechercher un plat"]').setValue('curry');
      expect(w.findAll('[data-recipe]').map((r) => r.attributes('data-recipe'))).toEqual(['6']);
      await w.get('[data-recipe="6"]').trigger('click');
      await flushPromises();
      expect(slotText(w, 0, 'dinner')).toContain('Curry de poulet');
    });
  });

  describe('“Choisir” on an empty slot', () => {
    it('opens the book search and fills the slot', async () => {
      const next = cells();
      next[7] = { recipe: lasagna };
      put.mockResolvedValue(answer(next));
      const w = await mountMenu();
      await slot(w, 3, 'dinner').get('[data-action="open-slot"]').trigger('click');
      await button(w, 'Choisir').trigger('click');
      await flushPromises();
      expect(w.text()).toContain('Respectent les règles');
      await w.get('[data-recipe="5"]').trigger('click');
      await flushPromises();
      expect(put.mock.calls[0][1].body).toEqual({ recipeId: 5, servings: 2 });
      expect(slotText(w, 3, 'dinner')).toContain('Lasagnes');
    });
  });

  describe('saving', () => {
    it('never refuses an edit because of a rule, and the banner names what is broken at once', async () => {
      let finish: (value: unknown) => void = () => {};
      post.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const w = await mountMenu();
      expect(rules(w)).toContain('Règles respectées');
      // The chili takes Tuesday lunch: the chicken meals are now three days apart
      await drag(w, [3, 'lunch'], slot(w, 1, 'lunch').element);
      expect(post).toHaveBeenCalled();
      expect(slotText(w, 1, 'lunch')).toContain('Chili');
      expect(rules(w)).toContain('règle non tenue');
      finish(answer(cells()));
    });

    it('goes back to the saved state with a retry when saving fails', async () => {
      post.mockRejectedValueOnce(new Error('offline'));
      const w = await mountMenu();
      await drag(w, [0, 'lunch'], slot(w, 2, 'lunch').element);
      expect(slotText(w, 0, 'lunch')).toContain('Dahl de lentilles');
      expect(slotText(w, 2, 'lunch')).toContain('Saumon vapeur');
      const alert = w.get('[role="alert"]');
      expect(alert.classes()).toContain('text-danger');
      expect(alert.text()).toContain('Réessayer');

      const next = cells();
      [next[0], next[4]] = [next[4], next[0]];
      post.mockResolvedValueOnce(answer(next));
      await button(w, 'Réessayer').trigger('click');
      await flushPromises();
      expect(post).toHaveBeenCalledTimes(2);
      expect(slotText(w, 0, 'lunch')).toContain('Saumon vapeur');
      expect(w.find('[role="alert"]').exists()).toBe(false);
    });

    it('goes back to the saved state when a replacement is not saved', async () => {
      put.mockResolvedValue({ error: { status: 500 } });
      const w = await mountMenu();
      await slot(w, 0, 'dinner').get('[data-action="open-slot"]').trigger('click');
      await button(w, 'Vider').trigger('click');
      await flushPromises();
      expect(slotText(w, 0, 'dinner')).toContain('Poulet basquaise');
      expect(w.get('[role="alert"]').text()).toContain('Réessayer');
    });
  });
});

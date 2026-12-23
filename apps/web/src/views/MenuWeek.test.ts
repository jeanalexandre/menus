import { flushPromises, mount } from '@vue/test-utils';
import { weekStartOf } from '@menus/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const get = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const del = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, PUT: put, POST: post, DELETE: del } }));

import MenuWeek from './MenuWeek.vue';

type Recipe = {
  id: number;
  name: string;
  protein: string | null;
  starch: string | null;
  quick: boolean;
  freezable: boolean;
  hasPhoto: boolean;
};
const dish = (id: number, name: string, protein: string, starch: string, flags = ''): Recipe => ({
  id,
  name,
  protein,
  starch,
  quick: flags.includes('q'),
  freezable: flags.includes('f'),
  hasPhoto: false,
});

const MEALS = ['lunch', 'dinner'] as const;

function week(
  weekStart: string,
  assignment: ({ recipe: Recipe; part: 1 | 2 | null } | null | 'off')[] = [],
  extra: Partial<{ dishCount: number; extras: unknown[]; preferences: unknown }> = {},
) {
  return {
    weekStart,
    dishCount: 5,
    preferences: { minQuick: 2, minFreezable: 2 },
    extras: [],
    ...extra,
    slots: Array.from({ length: 14 }, (_, i) => {
      const cell = assignment[i] ?? null;
      return {
        day: Math.floor(i / 2),
        meal: MEALS[i % 2],
        active: cell !== 'off',
        recipe: cell && cell !== 'off' ? cell.recipe : null,
        servings: cell && cell !== 'off' ? 2 : null,
        part: cell && cell !== 'off' ? cell.part : null,
      };
    }),
  };
}

const chicken = dish(1, 'Poulet basquaise', 'chicken', 'rice', 'qf');
const fish = dish(2, 'Saumon vapeur', 'fish', 'potatoes', 'q');
const lentils = dish(3, 'Dahl de lentilles', 'vegetarian', 'legumes', 'qf');
const chili = dish(4, 'Chili', 'beef', 'legumes', 'f');

// Monday lunch+dinner chicken (1/2 at Mon dinner, 2/2 Tue lunch), fish Wed, lentils Thu...
const proposed = (): Parameters<typeof week>[1] => [
  { recipe: lentils, part: 1 },
  { recipe: chicken, part: 1 },
  { recipe: chicken, part: 2 },
  { recipe: lentils, part: 2 },
  { recipe: fish, part: 1 },
  { recipe: fish, part: 2 },
  ...Array.from({ length: 8 }, () => 'off' as const),
];

const WEEK = '2026-12-28';

async function mountMenu(initial = week(WEEK)) {
  get.mockImplementation(
    async (path: string, options: { params: { path: { weekStart: string } } }) => {
      if (path === '/api/menu-weeks/{weekStart}') {
        return { data: { ...initial, weekStart: options.params.path.weekStart } };
      }
      if (path === '/api/recipes') {
        return {
          data: [
            {
              id: 20,
              name: 'Brownie',
              type: 'pastry',
              servings: 8,
              quick: false,
              freezable: false,
              hasPhoto: false,
            },
            {
              id: 21,
              name: 'Houmous',
              type: 'appetizer',
              servings: 4,
              quick: true,
              freezable: false,
              hasPhoto: false,
            },
            {
              id: 1,
              name: 'Poulet basquaise',
              type: 'dish',
              servings: 4,
              quick: false,
              freezable: false,
              hasPhoto: false,
            },
          ],
        };
      }
      throw new Error(`unexpected GET ${path}`);
    },
  );
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push('/menu');
  await router.isReady();
  const wrapper = mount(MenuWeek, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

const text = (w: ReturnType<typeof mount>, testid: string) =>
  w.get(`[data-testid="${testid}"]`).text();

describe('MenuWeek', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-30T10:00:00'));
    for (const m of [get, put, post, del]) m.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('opens on the current week, Monday to Sunday, with 14 slots', async () => {
    const wrapper = await mountMenu();
    expect(get).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}', {
      params: { path: { weekStart: weekStartOf('2026-12-30') } },
    });
    expect(wrapper.findAll('[data-testid="day"]')).toHaveLength(7);
    expect(wrapper.findAll('[data-testid="slot"]')).toHaveLength(14);
    expect(wrapper.text()).toContain('Lundi 28');
    expect(wrapper.text()).toContain('Dimanche 3');
  });

  it('goes to the previous and next week, each with its own menu', async () => {
    const wrapper = await mountMenu();
    await wrapper.get('button[aria-label="Semaine suivante"]').trigger('click');
    await flushPromises();
    expect(get).toHaveBeenLastCalledWith('/api/menu-weeks/{weekStart}', {
      params: { path: { weekStart: '2027-01-04' } },
    });
    await wrapper.get('button[aria-label="Semaine précédente"]').trigger('click');
    await wrapper.get('button[aria-label="Semaine précédente"]').trigger('click');
    await flushPromises();
    expect(get).toHaveBeenLastCalledWith('/api/menu-weeks/{weekStart}', {
      params: { path: { weekStart: '2026-12-21' } },
    });
  });

  describe('before the proposal', () => {
    it('counts the active slots and the plats to propose', async () => {
      const off = Array.from({ length: 14 }, (_, i) => (i === 13 ? 'off' : null)) as never;
      const wrapper = await mountMenu(week(WEEK, off));
      expect(text(wrapper, 'rules')).toContain('13 créneaux actifs sur 14');
      expect(text(wrapper, 'rules')).toContain('7 plats à proposer');
    });

    it('turns a slot off and on from its switch', async () => {
      put.mockResolvedValue({ data: week(WEEK, [null, null, null, null, 'off']) });
      const wrapper = await mountMenu();
      const toggle = wrapper.get('button[role="switch"][aria-label="Mardi soir à la maison"]');
      expect(toggle.attributes('aria-checked')).toBe('true');
      await toggle.trigger('click');
      await flushPromises();
      expect(put).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/slots/{day}/{meal}', {
        params: { path: { weekStart: '2026-12-28', day: 1, meal: 'dinner' } },
        body: { active: false },
      });
      expect(
        wrapper
          .get('button[role="switch"][aria-label="Mercredi midi à la maison"]')
          .attributes('aria-checked'),
      ).toBe('false');
      expect(wrapper.text()).toContain('Pas de repas à la maison');
    });

    it('sets the household minimums, 2 and 2 by default, and saves them', async () => {
      put.mockResolvedValue({ data: { minQuick: 3, minFreezable: 2 } });
      const wrapper = await mountMenu();
      expect(text(wrapper, 'min-quick')).toContain('2');
      expect(text(wrapper, 'min-freezable')).toContain('2');
      await wrapper.get('button[aria-label="Plus de plats rapides"]').trigger('click');
      await flushPromises();
      expect(put).toHaveBeenCalledWith('/api/preferences', {
        body: { minQuick: 3, minFreezable: 2 },
      });
      expect(text(wrapper, 'min-quick')).toContain('3');
    });

    it('proposes a menu on one click', async () => {
      post.mockResolvedValue({ data: week(WEEK, proposed()) });
      const wrapper = await mountMenu();
      await wrapper.get('button[data-action="propose"]').trigger('click');
      await flushPromises();
      expect(post).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/proposal', {
        params: { path: { weekStart: '2026-12-28' } },
      });
      expect(wrapper.text()).toContain('Poulet basquaise');
    });

    it('shows an error with a retry when the proposal fails', async () => {
      post.mockResolvedValue({ error: {} });
      const wrapper = await mountMenu();
      await wrapper.get('button[data-action="propose"]').trigger('click');
      await flushPromises();
      expect(wrapper.get('[role="alert"]').text()).toContain('La proposition a échoué');
    });

    it('invites to add recipes when the book has no dish', async () => {
      const wrapper = await mountMenu(week(WEEK, [], { dishCount: 0 }));
      expect(wrapper.text()).toContain('aucun plat');
      expect(wrapper.get('a[href="/livre/nouvelle"]').text()).toContain('Ajouter une recette');
      expect(wrapper.find('button[data-action="propose"]').exists()).toBe(false);
    });
  });

  describe('a proposed menu', () => {
    it('says the rules are held, with the counts of plats, quick and freezable', async () => {
      const wrapper = await mountMenu(
        week(WEEK, proposed(), { preferences: { minQuick: 2, minFreezable: 2 } }),
      );
      expect(text(wrapper, 'rules')).toBe(
        'Règles respectées · 3 plats · 3 rapides · 2 congelables',
      );
    });

    it('shows thumbnail, name, protein, starch, criteria, servings and the 1/2 – 2/2 mark', async () => {
      const wrapper = await mountMenu(week(WEEK, proposed()));
      const slots = wrapper.findAll('[data-testid="slot"]');
      const monDinner = slots[1];
      expect(monDinner.find('[data-pictogram], img').exists()).toBe(true);
      expect(monDinner.text()).toContain('Poulet basquaise');
      expect(monDinner.text()).toContain('Poulet');
      expect(monDinner.text()).toContain('Riz');
      expect(monDinner.text()).toContain('rapide');
      expect(monDinner.text()).toContain('congelable');
      expect(monDinner.text()).toContain('2 parts');
      expect(monDinner.get('[data-testid="pair"]').text()).toBe('1/2');
      expect(slots[2].get('[data-testid="pair"]').text()).toBe('2/2');
    });

    it('names each rule not held', async () => {
      const again = dish(5, 'Curry', 'chicken', 'rice', 'q');
      const cells = proposed() as { recipe: Recipe; part: 1 | 2 | null }[];
      cells[4] = { recipe: again, part: 1 };
      cells[5] = { recipe: again, part: 2 };
      const wrapper = await mountMenu(week(WEEK, cells));
      const rules = text(wrapper, 'rules');
      expect(rules).toContain('poulet deux fois : lundi, mercredi');
      expect(rules).toContain('riz deux fois : lundi, mercredi');
      expect(rules).not.toContain('Règles respectées');
    });

    it('names a minimum that is not reached', async () => {
      const wrapper = await mountMenu(
        week(WEEK, proposed(), { preferences: { minQuick: 2, minFreezable: 5 } }),
      );
      expect(text(wrapper, 'rules')).toContain('plats congelables : 2 au lieu de 5 au moins');
    });

    it('invites to add recipes when slots stay empty because the book has no dish', async () => {
      const wrapper = await mountMenu(week(WEEK, [], { dishCount: 0 }));
      expect(wrapper.text()).toContain('Ajoutez des recettes');
    });

    it('asks confirmation before proposing again, then replaces the menu', async () => {
      post.mockResolvedValue({
        data: week(WEEK, [
          { recipe: chili, part: 1 },
          { recipe: chili, part: 2 },
        ]),
      });
      const wrapper = await mountMenu(week(WEEK, proposed()));
      await wrapper.get('button[data-action="repropose"]').trigger('click');
      expect(post).not.toHaveBeenCalled();
      expect(wrapper.get('[role="alertdialog"]').text()).toContain('Remplacer le menu');
      await wrapper.get('button[data-action="cancel-repropose"]').trigger('click');
      expect(post).not.toHaveBeenCalled();
      expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false);
      await wrapper.get('button[data-action="repropose"]').trigger('click');
      await wrapper.get('button[data-action="confirm-repropose"]').trigger('click');
      await flushPromises();
      expect(post).toHaveBeenCalledOnce();
      expect(wrapper.text()).toContain('Chili');
      expect(wrapper.text()).not.toContain('Poulet basquaise');
    });

    it('no longer offers the on/off switches once proposed', async () => {
      const wrapper = await mountMenu(week(WEEK, proposed()));
      expect(wrapper.find('button[role="switch"]').exists()).toBe(false);
    });
  });

  describe('hors menu', () => {
    const extra = {
      id: 7,
      servings: 8,
      recipe: { id: 20, name: 'Brownie', type: 'pastry', servings: 8 },
    };

    it('shows the extras as chips with their servings, and removes one', async () => {
      del.mockResolvedValue({ data: week(WEEK, [], { extras: [] }) });
      const wrapper = await mountMenu(week(WEEK, [], { extras: [extra] }));
      expect(text(wrapper, 'extras')).toContain('Brownie · 8 parts');
      await wrapper.get('button[aria-label="Retirer Brownie"]').trigger('click');
      await flushPromises();
      expect(del).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/extras/{id}', {
        params: { path: { weekStart: '2026-12-28', id: 7 } },
      });
      expect(text(wrapper, 'extras')).not.toContain('Brownie');
    });

    it('opens the book filtered on pastry, appetizer and other, and adds the chosen recipe', async () => {
      post.mockResolvedValue({ data: week(WEEK, [], { extras: [extra] }) });
      const wrapper = await mountMenu();
      await wrapper.get('button[data-action="add-extra"]').trigger('click');
      const picker = wrapper.get('[role="dialog"]');
      expect(picker.text()).toContain('Brownie');
      expect(picker.text()).toContain('Houmous');
      expect(picker.text()).not.toContain('Poulet basquaise');
      await picker.get('button[data-recipe="20"]').trigger('click');
      await flushPromises();
      expect(post).toHaveBeenCalledWith('/api/menu-weeks/{weekStart}/extras', {
        params: { path: { weekStart: '2026-12-28' } },
        body: { recipeId: 20 },
      });
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
      expect(text(wrapper, 'extras')).toContain('Brownie · 8 parts');
    });
  });

  it('lays the week out as a list on phones and a 7-column grid on desktop', async () => {
    const wrapper = await mountMenu(week(WEEK, proposed()));
    const days = wrapper.get('[data-testid="days"]');
    expect(days.classes()).toContain('md:grid-cols-7');
    expect(days.classes()).toContain('flex-col');
  });

  it('shows an error with a retry when the week cannot be loaded', async () => {
    get.mockRejectedValue(new Error('offline'));
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/menu');
    const wrapper = mount(MenuWeek, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('Le menu n’a pas pu être chargé');
    expect(wrapper.get('[role="alert"] button').text()).toBe('Réessayer');
  });
});

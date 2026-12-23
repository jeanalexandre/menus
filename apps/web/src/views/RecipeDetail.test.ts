import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const get = vi.hoisted(() => vi.fn());
const del = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, DELETE: del } }));

import RecipeDetail from './RecipeDetail.vue';

const recipe = {
  id: 5,
  name: 'Poulet rôti',
  type: 'dish',
  quick: false,
  freezable: true,
  servings: 4,
  hasPhoto: false,
  instructions: 'Enfournez une heure.',
  protein: 'chicken',
  starch: 'potatoes',
  visibility: 'private',
  lines: [
    {
      ingredient: { id: 1, name: 'Poulet', aisle: 'butcher', hasPhoto: false },
      quantity: 1.5,
      unit: 'kg',
    },
    {
      ingredient: { id: 2, name: 'Sel', aisle: 'grocery', hasPhoto: true },
      quantity: 1,
      unit: 'pinch',
    },
    {
      ingredient: { id: 3, name: 'Crème', aisle: 'dairy', hasPhoto: false },
      quantity: 200,
      unit: 'ml',
    },
  ],
};

async function mountDetail() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push('/livre/5');
  await router.isReady();
  const wrapper = mount(RecipeDetail, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

const quantities = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('[data-testid="line"]').map((l) => l.get('[data-testid="amount"]').text());

describe('RecipeDetail', () => {
  beforeEach(() => {
    get.mockReset();
    del.mockReset();
    get.mockResolvedValue({ data: recipe });
  });

  it('shows the ingredients and the text', async () => {
    const { wrapper } = await mountDetail();
    expect(wrapper.text()).toContain('Poulet rôti');
    expect(wrapper.text()).toContain('Enfournez une heure.');
    expect(quantities(wrapper)).toEqual(['1,5 kg', '1 pincée', '200 ml']);
  });

  it('shows the pictogram of the aisle when the ingredient has no photo', async () => {
    const { wrapper } = await mountDetail();
    const lines = wrapper.findAll('[data-testid="line"]');
    expect(lines[0].find('[data-pictogram]').exists()).toBe(true);
    expect(lines[1].get('img').attributes('src')).toBe('/api/ingredients/2/photo?size=thumb');
  });

  it('follows − and + on all quantities, rounded readably, without touching the recipe', async () => {
    const { wrapper } = await mountDetail();
    await wrapper.get('button[aria-label="Une part de plus"]').trigger('click');
    expect(wrapper.get('[data-testid="servings"]').text()).toContain('5');
    expect(quantities(wrapper)).toEqual(['2 kg', '1,25 pincée', '250 ml']);
    await wrapper.get('button[aria-label="Une part de moins"]').trigger('click');
    await wrapper.get('button[aria-label="Une part de moins"]').trigger('click');
    expect(quantities(wrapper)).toEqual(['1,25 kg', '0,75 pincée', '150 ml']);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('writes the unit in the plural from two', async () => {
    get.mockResolvedValue({
      data: {
        ...recipe,
        lines: [
          { ...recipe.lines[1], quantity: 2 },
          { ...recipe.lines[1], quantity: 1.5 },
        ],
      },
    });
    const { wrapper } = await mountDetail();
    expect(quantities(wrapper)).toEqual(['2 pincées', '1,5 pincée']);
  });

  it('does not go below one part', async () => {
    const { wrapper } = await mountDetail();
    for (let i = 0; i < 6; i++)
      await wrapper.get('button[aria-label="Une part de moins"]').trigger('click');
    expect(wrapper.get('[data-testid="servings"]').text()).toContain('1');
    expect(
      wrapper.get('button[aria-label="Une part de moins"]').attributes('disabled'),
    ).toBeDefined();
  });

  it('deletes only after confirmation', async () => {
    del.mockResolvedValue({ response: new Response(null, { status: 204 }) });
    const { wrapper, router } = await mountDetail();
    await wrapper.get('button[data-action="delete"]').trigger('click');
    expect(del).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Supprimer cette recette ?');
    await wrapper.get('button[data-action="cancel-delete"]').trigger('click');
    expect(del).not.toHaveBeenCalled();
    await wrapper.get('button[data-action="delete"]').trigger('click');
    await wrapper.get('button[data-action="confirm-delete"]').trigger('click');
    await flushPromises();
    expect(del).toHaveBeenCalledWith('/api/recipes/{id}', { params: { path: { id: 5 } } });
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/livre'));
  });

  it('links to the edit form', async () => {
    const { wrapper } = await mountDetail();
    expect(wrapper.find('a[href="/livre/5/modifier"]').exists()).toBe(true);
  });
});

describe('RecipeDetail: recipe planned in the menu', () => {
  const uses = (count: number) =>
    get.mockImplementation(async (path: string) =>
      path === '/api/recipes/{id}/menu-uses' ? { data: { count } } : { data: recipe },
    );

  beforeEach(() => {
    get.mockReset();
    del.mockReset();
  });

  it('warns that the slots will be emptied before deleting', async () => {
    uses(3);
    const { wrapper } = await mountDetail();
    await wrapper.get('button[data-action="delete"]').trigger('click');
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/recipes/{id}/menu-uses', {
      params: { path: { id: 5 } },
    });
    const dialog = wrapper.get('[role="alertdialog"]');
    expect(dialog.text()).toContain('3 fois');
    expect(dialog.text()).toContain('seront vidés');
  });

  it('says nothing about the menu when the recipe is not planned', async () => {
    uses(0);
    const { wrapper } = await mountDetail();
    await wrapper.get('button[data-action="delete"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alertdialog"]').text()).not.toContain('menu');
  });
});

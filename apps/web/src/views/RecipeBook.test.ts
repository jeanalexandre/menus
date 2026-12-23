import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const get = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get } }));

import RecipeBook from './RecipeBook.vue';

const summary = (id: number, name: string, type: string, hasPhoto = false) => ({
  id,
  name,
  type,
  quick: false,
  freezable: false,
  servings: 4,
  hasPhoto,
});

async function mountBook() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push('/livre');
  await router.isReady();
  const wrapper = mount(RecipeBook, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe('RecipeBook', () => {
  beforeEach(() => get.mockReset());

  it('invites to add the first recipe when the book is empty', async () => {
    get.mockResolvedValue({ data: [] });
    const wrapper = await mountBook();
    expect(wrapper.text()).toContain('Ajoutez votre première recette');
    const button = wrapper.get('a[href="/livre/nouvelle"]');
    expect(button.text()).toContain('Ajouter une recette');
  });

  it('lists the recipes with their photo or the pictogram of their type', async () => {
    get.mockResolvedValue({
      data: [summary(1, 'Poulet rôti', 'dish', true), summary(2, 'Tarte', 'pastry')],
    });
    const wrapper = await mountBook();
    const rows = wrapper.findAll('li');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('Poulet rôti');
    expect(rows[0].get('img').attributes('src')).toBe('/api/recipes/1/photo?size=thumb');
    expect(rows[1].find('img').exists()).toBe(false);
    expect(rows[1].find('[data-pictogram]').exists()).toBe(true);
    expect(rows[0].get('a').attributes('href')).toBe('/livre/1');
  });

  it('searches by name', async () => {
    get.mockResolvedValue({ data: [summary(1, 'Poulet rôti', 'dish')] });
    const wrapper = await mountBook();
    await wrapper.get('input[type="search"]').setValue('pou');
    await flushPromises();
    expect(get).toHaveBeenLastCalledWith('/api/recipes', { params: { query: { q: 'pou' } } });
  });

  it('filters by type', async () => {
    get.mockResolvedValue({ data: [summary(2, 'Tarte', 'pastry')] });
    const wrapper = await mountBook();
    await wrapper.get('select[name="type"]').setValue('pastry');
    await flushPromises();
    expect(get).toHaveBeenLastCalledWith('/api/recipes', { params: { query: { type: 'pastry' } } });
  });

  it('says when nothing matches the search, without the first-recipe invitation', async () => {
    get.mockResolvedValueOnce({ data: [summary(1, 'Poulet', 'dish')] });
    const wrapper = await mountBook();
    get.mockResolvedValue({ data: [] });
    await wrapper.get('input[type="search"]').setValue('zzz');
    await flushPromises();
    expect(wrapper.text()).not.toContain('Ajoutez votre première recette');
    expect(wrapper.text()).toContain('Aucune recette ne correspond');
  });

  it('says what failed and offers to retry', async () => {
    get.mockResolvedValue({
      error: { status: 500 },
      response: new Response(null, { status: 500 }),
    });
    const wrapper = await mountBook();
    expect(wrapper.get('[role="alert"]').text()).toMatch(/Réessayer/);
  });
});

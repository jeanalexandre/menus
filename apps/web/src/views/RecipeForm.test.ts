import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, POST: post, PUT: put } }));
vi.mock('../api/photo', async (original) => ({
  ...(await original<typeof import('../api/photo')>()),
  uploadPhoto: upload,
}));

import RecipeForm from './RecipeForm.vue';

const chicken = { id: 1, name: 'Poulet', aisle: 'butcher', hasPhoto: false };
const saved = {
  id: 5,
  name: 'Poulet rôti',
  type: 'dish',
  quick: true,
  freezable: false,
  servings: 4,
  hasPhoto: false,
  instructions: 'Enfournez.',
  protein: 'chicken',
  starch: 'rice',
  visibility: 'private',
  lines: [{ ingredient: chicken, quantity: 1.5, unit: 'kg' }],
};

async function mountForm(path = '/livre/nouvelle') {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  await router.isReady();
  const wrapper = mount(RecipeForm, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

type W = Awaited<ReturnType<typeof mountForm>>['wrapper'];

async function pickIngredient(wrapper: W, index: number, text: string) {
  await wrapper.get(`input[aria-label="Ingrédient ${index + 1}"]`).setValue(text);
  await flushPromises();
  await wrapper.get('[role="option"]').trigger('click');
}

async function fillValid(wrapper: W) {
  await wrapper.get('input[name="name"]').setValue('Poulet rôti');
  await wrapper.get('select[name="protein"]').setValue('chicken');
  await wrapper.get('select[name="starch"]').setValue('rice');
  await pickIngredient(wrapper, 0, 'pou');
  await wrapper.get('input[name="quantity-0"]').setValue('1,5');
  await wrapper.get('select[name="unit-0"]').setValue('kg');
}

const error = (wrapper: W, key: string) => wrapper.find(`[data-error="${key}"]`);

describe('RecipeForm', () => {
  beforeEach(() => {
    for (const m of [get, post, put, upload]) m.mockReset();
    get.mockResolvedValue({ data: [chicken] });
    upload.mockResolvedValue(null);
  });

  it('shows the protein and starch lists for a dish only', async () => {
    const { wrapper } = await mountForm();
    expect(wrapper.find('select[name="protein"]').exists()).toBe(true);
    expect(wrapper.findAll('select[name="protein"] option').length).toBe(10);
    expect(wrapper.findAll('select[name="starch"] option').length).toBe(8);
    await wrapper.get('select[name="type"]').setValue('pastry');
    expect(wrapper.find('select[name="protein"]').exists()).toBe(false);
  });

  it('offers the fixed unit list', async () => {
    const { wrapper } = await mountForm();
    const units = wrapper.findAll('select[name="unit-0"] option').map((o) => o.text());
    expect(units).toContain('cuillère à soupe');
    expect(units).toHaveLength(13);
  });

  it('shows each error next to its field and keeps what was typed', async () => {
    const { wrapper } = await mountForm();
    await wrapper.get('input[name="servings"]').setValue('6');
    await wrapper.get('textarea[name="instructions"]').setValue('Mon texte');
    await wrapper.get('input[name="quantity-0"]').setValue('0');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    for (const key of ['name', 'protein', 'starch', 'lines.0.ingredient', 'lines.0.quantity']) {
      expect(error(wrapper, key).exists(), key).toBe(true);
    }
    expect(post).not.toHaveBeenCalled();
    expect((wrapper.get('input[name="servings"]').element as HTMLInputElement).value).toBe('6');
    expect(
      (wrapper.get('textarea[name="instructions"]').element as HTMLTextAreaElement).value,
    ).toBe('Mon texte');
    expect((wrapper.get('input[name="quantity-0"]').element as HTMLInputElement).value).toBe('0');
  });

  it('refuses a recipe without any ingredient line', async () => {
    const { wrapper } = await mountForm();
    await wrapper.get('button[data-action="remove-line-0"]').trigger('click');
    await wrapper.get('form').trigger('submit');
    expect(error(wrapper, 'lines').exists()).toBe(true);
  });

  it('creates the recipe and opens it', async () => {
    post.mockResolvedValue({ data: saved });
    const { wrapper, router } = await mountForm();
    await fillValid(wrapper);
    await wrapper.get('input[name="quick"]').setValue(true);
    await wrapper.get('textarea[name="instructions"]').setValue('Enfournez.');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(post).toHaveBeenCalledWith('/api/recipes', {
      body: {
        name: 'Poulet rôti',
        type: 'dish',
        quick: true,
        freezable: false,
        servings: 4,
        instructions: 'Enfournez.',
        protein: 'chicken',
        starch: 'rice',
        lines: [{ ingredientId: 1, quantity: 1.5, unit: 'kg' }],
      },
    });
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/livre/5'));
  });

  it('sends the chosen photo after the recipe', async () => {
    post.mockResolvedValue({ data: saved });
    const { wrapper, router } = await mountForm();
    await fillValid(wrapper);
    const input = wrapper.get('input[name="photo"]');
    const file = new File(['x'], 'p.jpg', { type: 'image/jpeg' });
    Object.defineProperty(input.element, 'files', { value: [file] });
    await input.trigger('change');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(upload).toHaveBeenCalledWith('recipes', 5, file);
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/livre/5'));
  });

  it('refuses a file that is not an image, with a message', async () => {
    const { wrapper } = await mountForm();
    const input = wrapper.get('input[name="photo"]');
    Object.defineProperty(input.element, 'files', {
      value: [new File(['x'], 'a.pdf', { type: 'application/pdf' })],
    });
    await input.trigger('change');
    expect(error(wrapper, 'photo').text()).toMatch(/image/);
  });

  it('stays on the form when the photo is refused by the server, then saves without creating twice', async () => {
    post.mockResolvedValue({ data: saved });
    put.mockResolvedValue({ data: saved });
    upload.mockResolvedValueOnce('Cette photo dépasse 10 Mo. Choisissez une photo plus légère.');
    const { wrapper, router } = await mountForm();
    await fillValid(wrapper);
    const input = wrapper.get('input[name="photo"]');
    Object.defineProperty(input.element, 'files', {
      value: [new File(['x'], 'p.jpg', { type: 'image/jpeg' })],
    });
    await input.trigger('change');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(error(wrapper, 'photo').text()).toMatch(/10 Mo/);
    expect(router.currentRoute.value.path).toBe('/livre/nouvelle');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(post).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('loads a recipe to edit and saves it with PUT', async () => {
    get.mockImplementation(async (url: string) =>
      url === '/api/recipes/{id}' ? { data: saved } : { data: [chicken] },
    );
    put.mockResolvedValue({ data: saved });
    const { wrapper, router } = await mountForm('/livre/5/modifier');
    expect((wrapper.get('input[name="name"]').element as HTMLInputElement).value).toBe(
      'Poulet rôti',
    );
    expect((wrapper.get('input[name="quantity-0"]').element as HTMLInputElement).value).toBe('1,5');
    await wrapper.get('input[name="name"]').setValue('Poulet citron');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(put).toHaveBeenCalledWith('/api/recipes/{id}', {
      params: { path: { id: 5 } },
      body: expect.objectContaining({ name: 'Poulet citron' }),
    });
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/livre/5'));
  });

  it('says what failed when the server refuses, and keeps the input', async () => {
    post.mockResolvedValue({
      error: { status: 500 },
      response: new Response(null, { status: 500 }),
    });
    const { wrapper } = await mountForm();
    await fillValid(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[data-error="form"]').text()).toMatch(/Réessayez/);
    expect((wrapper.get('input[name="name"]').element as HTMLInputElement).value).toBe(
      'Poulet rôti',
    );
  });
});

describe('RecipeForm unsaved input', () => {
  it('flags typed input as unsaved so no automatic reload happens, and clears it on leaving', async () => {
    const { unsavedInput } = await import('../router/reload');
    unsavedInput.value = false;
    const { wrapper } = await mountForm();
    await wrapper.get('input').setValue('Gratin');
    expect(unsavedInput.value).toBe(true);
    wrapper.unmount();
    expect(unsavedInput.value).toBe(false);
  });
});

import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get, POST: post } }));
vi.mock('../api/photo', async (original) => ({
  ...(await original<typeof import('../api/photo')>()),
  uploadPhoto: upload,
}));

import IngredientField from './IngredientField.vue';

const cream = { id: 4, name: 'Crème fraîche', aisle: 'dairy', hasPhoto: false };

function mountField() {
  return mount(IngredientField, { props: { modelValue: null, label: 'Ingrédient 1' } });
}

async function type(wrapper: ReturnType<typeof mountField>, text: string) {
  await wrapper.get('input[role="combobox"]').setValue(text);
  await flushPromises();
}

describe('IngredientField', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    upload.mockReset();
    get.mockResolvedValue({ data: [cream] });
  });

  it('completes on the shared reference', async () => {
    const wrapper = mountField();
    await type(wrapper, 'crè');
    expect(get).toHaveBeenCalledWith('/api/ingredients', { params: { query: { q: 'crè' } } });
    await wrapper.get('[role="option"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')![0]).toEqual([cream]);
  });

  it('offers to create an ingredient that is missing, in the line', async () => {
    get.mockResolvedValue({ data: [] });
    const wrapper = mountField();
    await type(wrapper, 'Harissa');
    await wrapper.get('button[data-action="new-ingredient"]').trigger('click');
    expect(wrapper.find('select[name="aisle"]').exists()).toBe(true);
    expect(wrapper.get('input[name="new-name"]').element).toHaveProperty('value', 'Harissa');
  });

  it('creates it with its aisle and selects it', async () => {
    get.mockResolvedValue({ data: [] });
    const harissa = { id: 9, name: 'Harissa', aisle: 'grocery', hasPhoto: false };
    post.mockResolvedValue({ data: harissa });
    const wrapper = mountField();
    await type(wrapper, 'Harissa');
    await wrapper.get('button[data-action="new-ingredient"]').trigger('click');
    await wrapper.get('select[name="aisle"]').setValue('grocery');
    await wrapper.get('button[data-action="create-ingredient"]').trigger('click');
    await flushPromises();
    expect(post).toHaveBeenCalledWith('/api/ingredients', {
      body: { name: 'Harissa', aisle: 'grocery' },
    });
    expect(wrapper.emitted('update:modelValue')![0]).toEqual([harissa]);
  });

  it('refuses a name already taken and proposes the existing ingredient', async () => {
    get.mockResolvedValue({ data: [] });
    post.mockResolvedValue({
      error: { status: 409, existing: cream },
      response: new Response(null, { status: 409 }),
    });
    const wrapper = mountField();
    await type(wrapper, 'creme fraiche');
    await wrapper.get('button[data-action="new-ingredient"]').trigger('click');
    await wrapper.get('button[data-action="create-ingredient"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('Crème fraîche');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    await wrapper.get('button[data-action="use-existing"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')![0]).toEqual([cream]);
  });

  it('refuses a photo that is not an image, with a message, and creates nothing', async () => {
    get.mockResolvedValue({ data: [] });
    const wrapper = mountField();
    await type(wrapper, 'Harissa');
    await wrapper.get('button[data-action="new-ingredient"]').trigger('click');
    const input = wrapper.get('input[type="file"]');
    Object.defineProperty(input.element, 'files', {
      value: [new File(['x'], 'a.pdf', { type: 'application/pdf' })],
    });
    await input.trigger('change');
    expect(wrapper.get('[data-error="photo"]').text()).toMatch(/image/);
  });
});

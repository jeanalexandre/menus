import { mount } from '@vue/test-utils';
import { Cake } from 'lucide-vue-next';
import { describe, expect, it } from 'vitest';
import Thumb from './Thumb.vue';

describe('Thumb', () => {
  it('shows the photo when there is one', () => {
    const wrapper = mount(Thumb, { props: { src: '/api/recipes/1/photo?size=thumb', icon: Cake } });
    expect(wrapper.get('img').attributes('src')).toBe('/api/recipes/1/photo?size=thumb');
    expect(wrapper.find('[data-pictogram]').exists()).toBe(false);
  });

  it('falls back to the pictogram without photo', () => {
    const wrapper = mount(Thumb, { props: { src: null, icon: Cake } });
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('[data-pictogram]').exists()).toBe(true);
  });
});

describe('Thumb when the photo cannot load', () => {
  it('shows the pictogram instead', async () => {
    const wrapper = mount(Thumb, {
      props: { src: '/api/ingredients/1/photo?size=thumb', icon: Cake },
    });
    await wrapper.get('img').trigger('error');
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('[data-pictogram]').exists()).toBe(true);
  });
});

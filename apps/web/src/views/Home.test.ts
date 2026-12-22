import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { GET: get } }));

import Home from './Home.vue';

describe('Home', () => {
  beforeEach(() => get.mockReset());

  it('shows the greeting read by the API', async () => {
    get.mockResolvedValue({ data: [{ id: 1, message: 'Bonjour depuis la base' }] });
    const wrapper = mount(Home);
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/greetings');
    expect(wrapper.get('[data-testid="greeting"]').text()).toBe('Bonjour depuis la base');
  });

  it('says what failed and what to do when the API does not answer', async () => {
    get.mockResolvedValue({ error: { status: 500 } });
    const wrapper = mount(Home);
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toMatch(/Rechargez la page/);
  });
});

import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';
import AppShell from './AppShell.vue';

async function mountAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  await router.isReady();
  return mount(AppShell, { global: { plugins: [router] } });
}

describe('AppShell', () => {
  it('offers navigation to the four sections', async () => {
    const wrapper = await mountAt('/');
    const links = wrapper.findAll('nav a').map((link) => [link.text(), link.attributes('href')]);
    expect(links).toEqual([
      ['Livre', '/livre'],
      ['Menu', '/menu'],
      ['Courses', '/courses'],
      ['Réglages', '/reglages'],
    ]);
  });

  it('marks the current section for assistive technology', async () => {
    const wrapper = await mountAt('/courses');
    const current = wrapper.findAll('nav a[aria-current="page"]');
    expect(current.map((link) => link.text())).toEqual(['Courses']);
  });
});

describe('AppShell sign-out', () => {
  it('closes the session and returns to the login screen', async () => {
    const post = vi.fn().mockResolvedValue({});
    vi.doMock('../api/client', () => ({ api: { POST: post } }));
    vi.resetModules();
    const { default: Shell } = await import('./AppShell.vue');
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push('/courses');
    await router.isReady();
    const wrapper = mount(Shell, { global: { plugins: [router] } });
    const button = wrapper.findAll('nav button').find((b) => b.text() === 'Se déconnecter');
    expect(button).toBeDefined();
    await button!.trigger('click');
    await flushPromises();
    expect(post).toHaveBeenCalledWith('/api/auth/logout');
    expect(router.currentRoute.value.path).toBe('/connexion');
  });
});

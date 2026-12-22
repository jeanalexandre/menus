import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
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

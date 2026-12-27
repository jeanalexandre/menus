import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

vi.mock('../api/client', () => ({ api: { POST: vi.fn(), GET: vi.fn() } }));

import AppShell from './AppShell.vue';
import Login from '../views/Login.vue';

const credit = "Fait avec l'usine";

async function mountAt(component: typeof AppShell | typeof Login, path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  await router.isReady();
  return mount(component, { global: { plugins: [router] }, attachTo: document.body });
}

/** The page footer: a <footer> outside <main>, <article>, <aside>, <nav>, <section> is a `contentinfo` landmark. */
function contentinfo(wrapper: VueWrapper) {
  const footers = wrapper
    .findAll('footer')
    .filter((f) => !f.element.closest('main, article, aside, nav, section'));
  expect(footers).toHaveLength(1);
  return footers[0]!;
}

describe('page credit', () => {
  it.each(['/livre', '/menu', '/courses', '/reglages'])(
    'shows the exact credit as plain text in the shell footer on %s',
    async (path) => {
      const wrapper = await mountAt(AppShell, path);
      const footer = contentinfo(wrapper);
      expect(footer.text()).toBe(credit);
      expect(footer.findAll('a, button, [tabindex], [role="link"], [role="button"]')).toEqual([]);
      wrapper.unmount();
    },
  );

  it('sits in the main column, after the screen content and outside the navigation', async () => {
    const wrapper = await mountAt(AppShell, '/menu');
    const footer = contentinfo(wrapper).element;
    const main = wrapper.get('main').element;
    expect(footer.parentElement).toBe(main.parentElement);
    expect(main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(footer.closest('nav')).toBeNull();
    wrapper.unmount();
  });

  it('shows the credit on the login screen too', async () => {
    const wrapper = await mountAt(Login, '/connexion');
    const footer = contentinfo(wrapper);
    expect(footer.text()).toBe(credit);
    expect(footer.findAll('a, button')).toEqual([]);
    wrapper.unmount();
  });

  it('colours the credit with the muted token', async () => {
    const wrapper = await mountAt(Login, '/connexion');
    expect(contentinfo(wrapper).classes()).toContain('text-muted');
    wrapper.unmount();
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('credit contrast', () => {
  const tokens = readFileSync(join(import.meta.dirname, '..', 'styles', 'tokens.css'), 'utf8');
  const pair = (name: string) => {
    const match = tokens.match(new RegExp(`--${name}: light-dark\\((#\\w{6}), (#\\w{6})\\)`));
    expect(match, name).not.toBeNull();
    return { light: match![1]!, dark: match![2]! };
  };

  it.each(['light', 'dark'] as const)('keeps muted on surface at 4.5:1 at least (%s)', (theme) => {
    expect(contrast(pair('muted')[theme], pair('surface')[theme])).toBeGreaterThanOrEqual(4.5);
  });
});

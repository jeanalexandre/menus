import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { routes } from '../router/routes';

const post = vi.hoisted(() => vi.fn());
vi.mock('../api/client', () => ({ api: { POST: post } }));

import Login from './Login.vue';

async function mountLogin() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push('/connexion');
  await router.isReady();
  const wrapper = mount(Login, { global: { plugins: [router] } });
  return { wrapper, router };
}

async function submit(wrapper: ReturnType<typeof mount>, username: string, password: string) {
  await wrapper.get('input[name="username"]').setValue(username);
  await wrapper.get('input[name="password"]').setValue(password);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
}

const failure = (status: number, headers: Record<string, string> = {}) => ({
  error: { status },
  response: new Response(null, { status, headers }),
});

describe('Login', () => {
  beforeEach(() => {
    post.mockReset();
  });

  it('opens Menu with the right credentials', async () => {
    post.mockResolvedValue({ response: new Response(null, { status: 204 }) });
    const { wrapper, router } = await mountLogin();
    await submit(wrapper, 'anna', 'secret');
    expect(post).toHaveBeenCalledWith('/api/auth/login', {
      body: { username: 'anna', password: 'secret' },
    });
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/menu'));
  });

  it('shows one message that does not say which field is wrong, and keeps the identifier', async () => {
    post.mockResolvedValue(failure(401));
    const { wrapper, router } = await mountLogin();
    await submit(wrapper, 'anna', 'wrong');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Identifiant ou mot de passe incorrect. Vérifiez votre saisie.',
    );
    expect((wrapper.get('input[name="username"]').element as HTMLInputElement).value).toBe('anna');
    expect(router.currentRoute.value.path).toBe('/connexion');
  });

  it('says when attempts are refused for a while, and for how long', async () => {
    post.mockResolvedValue(failure(429, { 'Retry-After': '780' }));
    const { wrapper } = await mountLogin();
    await submit(wrapper, 'anna', 'wrong');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Trop de tentatives échouées. Réessayez dans 13 minutes.',
    );
  });

  it('says what failed when the server does not answer', async () => {
    post.mockImplementation(async () => {
      throw new TypeError('network');
    });
    const { wrapper } = await mountLogin();
    await submit(wrapper, 'anna', 'secret');
    expect(wrapper.get('[role="alert"]').text()).toMatch(/Réessayez/);
  });

  it('labels both fields', async () => {
    const { wrapper } = await mountLogin();
    expect(wrapper.findAll('label').map((l) => l.text())).toEqual(['Identifiant', 'Mot de passe']);
    expect(wrapper.get('button[type="submit"]').text()).toBe('Se connecter');
  });
});

describe('Login after an application update', () => {
  it('never claims the server is silent once it accepted the login', async () => {
    post.mockResolvedValue({ response: new Response(null, { status: 204 }) });
    const missing = [
      ...routes.filter((r) => r.name !== 'menu-week'),
      {
        path: '/menu',
        name: 'menu-week',
        component: () =>
          Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
      },
    ];
    const router = createRouter({ history: createMemoryHistory(), routes: missing });
    await router.push('/connexion');
    const wrapper = mount(Login, { global: { plugins: [router] } });
    await submit(wrapper, 'anna', 'secret');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });
});

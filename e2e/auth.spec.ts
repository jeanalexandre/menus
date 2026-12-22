import { expect, test } from '@playwright/test';
import { logIn, username } from './login.js';

test('a page without a session redirects to the login screen', async ({ page }) => {
  await page.goto('/courses');
  await expect(page).toHaveURL(/\/connexion$/);
});

test('the API answers 401 without a session, except health and login', async ({ request }) => {
  expect((await request.get('/api/greetings')).status()).toBe(401);
  expect((await request.get('/api/auth/session')).status()).toBe(401);
  expect((await request.get('/api/health')).status()).toBe(200);
});

test('wrong credentials show one message and keep the identifier', async ({ page }) => {
  await page.goto('/connexion');
  await page.getByLabel('Identifiant').fill(username);
  await page.getByLabel('Mot de passe').fill('definitely wrong');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Identifiant ou mot de passe incorrect. Vérifiez votre saisie.',
  );
  await expect(page.getByLabel('Identifiant')).toHaveValue(username);
});

test('the session cookie is httpOnly, Secure, SameSite and lasts 30 days', async ({
  page,
  context,
}) => {
  await logIn(page);
  const cookie = (await context.cookies()).find((c) => c.name === 'session');
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });
  const days = (cookie!.expires - Date.now() / 1000) / 86400;
  expect(days).toBeGreaterThan(29);
  expect(days).toBeLessThanOrEqual(30);
});

test('two devices can be signed in at once, and sign-out ends one session', async ({ browser }) => {
  const first = await browser.newPage();
  const second = await browser.newPage();
  await logIn(first);
  await logIn(second);
  await first.getByRole('navigation').getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(first).toHaveURL(/\/connexion$/);
  await second.goto('/courses');
  await expect(second).toHaveURL(/\/courses$/);
});

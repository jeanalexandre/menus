import { expect, test } from '@playwright/test';
import { logIn } from './login.js';

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test('the home page shows the value read from the database', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('greeting')).toHaveText('Bonjour, la base de données répond.');
});

test('the shell links to the four sections', async ({ page }) => {
  await page.goto('/');
  for (const label of ['Livre', 'Menu', 'Courses', 'Réglages']) {
    await expect(page.getByRole('navigation').getByRole('link', { name: label })).toBeVisible();
  }
});

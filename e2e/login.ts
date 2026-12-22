import { expect, type Page } from '@playwright/test';

export const username = process.env.AUTH_USERNAME ?? '';
export const password = process.env.AUTH_PASSWORD ?? '';

export async function logIn(page: Page): Promise<void> {
  await page.goto('/connexion');
  await page.getByLabel('Identifiant').fill(username);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/menu$/);
}

import { expect, test, type APIRequestContext } from '@playwright/test';
import { logIn } from './login.js';

/** Monday of the current week, as the app computes it: local date, `YYYY-MM-DD`. */
function currentWeekStart(): string {
  const now = new Date();
  const sinceMonday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/** An extra ("hors menu") of one new ingredient on the current week: the list holds that line. */
async function plan(request: APIRequestContext, name: string, weekStart: string) {
  const ingredient = await request.post('/api/ingredients', { data: { name, aisle: 'produce' } });
  expect(ingredient.ok()).toBe(true);
  const { id: ingredientId } = await ingredient.json();
  const recipe = await request.post('/api/recipes', {
    data: {
      name: `Tarte ${name}`,
      type: 'pastry',
      quick: false,
      freezable: false,
      servings: 4,
      instructions: '',
      lines: [{ ingredientId, quantity: 300, unit: 'g' }],
    },
  });
  expect(recipe.ok()).toBe(true);
  const { id: recipeId } = await recipe.json();
  const extra = await request.post(`/api/menu-weeks/${weekStart}/extras`, { data: { recipeId } });
  expect(extra.ok()).toBe(true);
  return ingredientId as number;
}

async function isTaken(request: APIRequestContext, weekStart: string, ingredientId: number) {
  const response = await request.get(`/api/shopping-lists/${weekStart}`);
  const list = await response.json();
  return list.items.find((i: { ingredientId: number }) => i.ingredientId === ingredientId)?.taken;
}

test('the shopping list can be ticked without network, and the ticks arrive when it is back', async ({
  page,
  context,
}) => {
  const weekStart = currentWeekStart();
  const name = `Poireau e2e ${Date.now()}`;
  await logIn(page);
  const ingredientId = await plan(page.request, name, weekStart);

  await page.goto('/courses');
  const item = page.getByRole('checkbox', { name: new RegExp(name) });
  await expect(item).toBeVisible();
  await expect(item).toContainText('300 g');

  // Targets: 26 px box, 44 px row at least.
  const box = await item.getByTestId('box').boundingBox();
  const row = await item.boundingBox();
  expect(box?.width).toBe(26);
  expect(box?.height).toBe(26);
  expect(row?.height).toBeGreaterThanOrEqual(44);

  // The list is opened once on this device; the service worker must be in charge before we cut the network.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(item).toBeVisible();
  await page.getByRole('tab', { name: /Au magasin/ }).click();

  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByTestId('offline')).toBeVisible();
  await expect(item).toBeVisible();

  await item.click();
  await expect(item).toHaveAttribute('aria-checked', 'true');

  // Closed and reopened without network: the tick is still there, and no login screen.
  await page.reload();
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByTestId('offline')).toBeVisible();
  await expect(item).toHaveAttribute('aria-checked', 'true');

  // The network is back: the tick is sent without any action.
  await context.setOffline(false);
  await expect(page.getByTestId('offline')).toBeHidden();
  await expect.poll(() => isTaken(page.request, weekStart, ingredientId)).toBe(true);
});

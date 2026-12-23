import { expect, type Page } from '@playwright/test';

const PROTEINS = ['chicken', 'fish', 'beef', 'pork', 'lamb', 'eggs', 'vegetarian', 'seafood'];
const STARCHES = ['rice', 'potatoes', 'pasta', 'semolina-wheat', 'bread-dough', 'legumes', 'none'];

/** Adds dishes to the book, with names unique to this run so reruns never collide. */
export async function addDishes(page: Page, count = 8): Promise<string[]> {
  const created = await page.request.post('/api/ingredients', {
    data: { name: 'Ingrédient de test', aisle: 'produce' },
  });
  const ingredient =
    created.status() === 409 ? (await created.json()).existing : await created.json();
  const run = Date.now().toString(36);
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    const name = `Plat ${run} ${i + 1}`;
    const response = await page.request.post('/api/recipes', {
      data: {
        name,
        type: 'dish',
        quick: i % 2 === 0,
        freezable: i % 3 === 0,
        servings: 4,
        instructions: '',
        protein: PROTEINS[i % PROTEINS.length],
        starch: STARCHES[i % STARCHES.length],
        lines: [{ ingredientId: ingredient.id, quantity: 1, unit: 'piece' }],
      },
    });
    expect(response.ok()).toBe(true);
    names.push(name);
  }
  return names;
}

/** Opens the menu and makes sure the current week holds a proposed menu. */
export async function openProposedMenu(page: Page): Promise<void> {
  await page.goto('/menu');
  const propose = page.getByRole('button', { name: 'Proposer un menu' });
  const again = page.getByRole('button', { name: 'Reproposer tout' });
  await expect(propose.or(again)).toBeVisible();
  // A week already proposed shows its old handles while the new proposal is computed:
  // wait for the answer, or a test would read meals that are about to be replaced.
  const proposed = page.waitForResponse(
    (response) => /\/api\/menu-weeks\/[^/]+\/proposal$/.test(response.url()) && response.ok(),
  );
  if (await propose.isVisible()) {
    await propose.click();
  } else {
    await again.click();
    await page.getByRole('button', { name: 'Reproposer', exact: true }).click();
  }
  await proposed;
  await expect(page.getByText('Proposition en cours…')).toHaveCount(0);
  await expect(page.getByTestId('slot').first().getByTestId('handle')).toBeVisible();
}

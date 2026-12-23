import { expect, test, type Locator, type Page } from '@playwright/test';
import { logIn } from './login.js';
import { addDishes, openProposedMenu } from './seed.js';

const slot = (page: Page, day: number, meal: 'lunch' | 'dinner') =>
  page.locator(`[data-testid="slot"][data-day="${day}"][data-meal="${meal}"]`);

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error('not visible');
  return found;
}

function weekStart(): string {
  const now = new Date();
  const sinceMonday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/** Puts a new dish with this name in the slot, through the API. */
async function place(page: Page, name: string, day: number, meal: 'lunch' | 'dinner') {
  const ingredient = await (
    await page.request.post('/api/ingredients', {
      data: { name: 'Ingrédient de test', aisle: 'produce' },
    })
  ).json();
  const created = await page.request.post('/api/recipes', {
    data: {
      name,
      type: 'dish',
      quick: true,
      freezable: true,
      servings: 4,
      instructions: '',
      protein: 'chicken',
      starch: 'rice',
      lines: [
        { ingredientId: ingredient.id ?? ingredient.existing?.id, quantity: 1, unit: 'piece' },
      ],
    },
  });
  expect(created.ok()).toBe(true);
  const recipe = await created.json();
  const put = await page.request.put(`/api/menu-weeks/${weekStart()}/slots/${day}/${meal}/meal`, {
    data: { recipeId: recipe.id, servings: 2 },
  });
  expect(put.ok()).toBe(true);
}

const SHORT = 'Riz';
const LONG =
  'Gratin dauphinois de pommes de terre, courgettes et poireaux fondants au fromage de chèvre';

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await logIn(page);
    await addDishes(page);
    await openProposedMenu(page);
    // Short and long names in the same row, and a slot turned off
    const run = Date.now().toString(36);
    for (let day = 0; day < 7; day++) {
      await place(
        page,
        day % 2 === 0 ? `${SHORT} ${run}${day}` : `${LONG} ${run}${day}`,
        day,
        'lunch',
      );
    }
    const off = await page.request.put(`/api/menu-weeks/${weekStart()}/slots/6/dinner`, {
      data: { active: false },
    });
    expect(off.ok()).toBe(true);
    await page.reload();
    await expect(slot(page, 6, 'lunch')).toBeVisible();
  });

  test('the week is a grid: day headings on top, one row per meal, its label on the left', async ({
    page,
  }) => {
    const headings = page.getByTestId('day-heading');
    await expect(headings).toHaveCount(7);
    const tops = await Promise.all((await headings.all()).map(async (h) => (await box(h)).y));
    expect(new Set(tops.map(Math.round)).size).toBe(1);

    const lunch = await box(page.getByTestId('row-label').nth(0));
    const dinner = await box(page.getByTestId('row-label').nth(1));
    await expect(page.getByTestId('row-label').nth(0)).toHaveText('Midi');
    await expect(page.getByTestId('row-label').nth(1)).toHaveText('Soir');
    const first = await box(slot(page, 0, 'lunch'));
    const firstDinner = await box(slot(page, 0, 'dinner'));
    expect(lunch.x + lunch.width).toBeLessThanOrEqual(first.x);
    expect(dinner.x + dinner.width).toBeLessThanOrEqual(firstDinner.x);
    expect(firstDinner.y).toBeGreaterThan(first.y + first.height - 1);
    expect(first.y).toBeGreaterThan((await box(headings.first())).y);

    for (let day = 1; day < 7; day++) {
      const cell = await box(slot(page, day, 'lunch'));
      const before = await box(slot(page, day - 1, 'lunch'));
      expect(Math.round(cell.y)).toBe(Math.round(first.y));
      expect(cell.x).toBeGreaterThanOrEqual(before.x + before.width - 1);
      expect(Math.round(cell.width)).toBe(Math.round(first.width));
    }
    // The label of a cell is the row's: it is not repeated inside the cells
    await expect(slot(page, 0, 'lunch').getByText('Midi', { exact: true })).toBeHidden();
  });

  test('the cells of a row have the same height whatever the length of the name', async ({
    page,
  }) => {
    const short = slot(page, 0, 'lunch');
    const long = slot(page, 1, 'lunch');
    const nameOf = (cell: Locator) => cell.getByTestId('meal-name');
    expect((await box(nameOf(long))).height).toBeGreaterThan((await box(nameOf(short))).height);

    for (const meal of ['lunch', 'dinner'] as const) {
      const heights: number[] = [];
      for (let day = 0; day < 7; day++)
        heights.push(Math.round((await box(slot(page, day, meal))).height));
      expect(new Set(heights).size).toBe(1);
      expect(heights[0]).toBeGreaterThanOrEqual(104);
    }
    // The slot that is off is as wide and tall as the others
    const off = await box(slot(page, 6, 'dinner'));
    const other = await box(slot(page, 5, 'dinner'));
    expect(Math.round(off.width)).toBe(Math.round(other.width));
    expect(Math.round(off.height)).toBe(Math.round(other.height));
  });

  test('a cell shows the photo, the name, the criteria, then the actions of the slot', async ({
    page,
  }) => {
    const cell = slot(page, 0, 'lunch');
    const parts = ['slot-photo', 'meal-name', 'slot-criteria', 'slot-actions'];
    const tops: number[] = [];
    for (const id of parts) tops.push((await box(cell.getByTestId(id))).y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops.map(Math.round)).size).toBe(4);

    const actions = cell.getByTestId('slot-actions');
    await expect(actions.getByRole('button', { name: /^Remplacer/ })).toBeVisible();
    await expect(actions.getByRole('button', { name: /^Vider/ })).toBeVisible();
    await expect(actions.getByTestId('slot-servings')).toHaveText('2 parts');
  });

  test('the actions work without opening the panel', async ({ page }) => {
    const cell = slot(page, 0, 'lunch');
    const actions = cell.getByTestId('slot-actions');

    await actions.getByRole('button', { name: /^Plus de parts/ }).click();
    await expect(actions.getByTestId('slot-servings')).toHaveText('3 parts');
    await actions.getByRole('button', { name: /^Moins de parts/ }).click();
    await expect(actions.getByTestId('slot-servings')).toHaveText('2 parts');

    await actions.getByRole('button', { name: /^Remplacer/ }).click();
    await expect(page.getByTestId('candidate')).toBeVisible();
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: /Fermer|Revenir/ })
      .first()
      .click();
    await expect(page.getByTestId('candidate')).toHaveCount(0);

    await actions.getByRole('button', { name: /^Vider/ }).click();
    await expect(cell.getByTestId('meal-name')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the slot that is off is dashed with its text centred', async ({ page }) => {
    const off = slot(page, 6, 'dinner');
    await expect(off).toHaveCSS('border-top-style', 'dashed');
    await expect(off.getByText('Pas de repas à la maison')).toBeVisible();
    const cell = await box(off);
    const text = await box(off.getByText('Pas de repas à la maison'));
    expect(Math.abs(text.x + text.width / 2 - (cell.x + cell.width / 2))).toBeLessThan(4);
  });
});

test.describe('below 768 px', () => {
  test.use({ viewport: { width: 767, height: 900 } });

  test('the week stays a list of days, with the meal in each cell and no action', async ({
    page,
  }) => {
    await logIn(page);
    await addDishes(page);
    await openProposedMenu(page);
    const lunch = await box(slot(page, 0, 'lunch'));
    const next = await box(slot(page, 1, 'lunch'));
    expect(next.y).toBeGreaterThan(lunch.y + lunch.height - 1);
    await expect(slot(page, 0, 'lunch').getByText('Midi', { exact: true })).toBeVisible();
    await expect(page.getByTestId('slot-actions').first()).toBeHidden();
    await expect(page.getByTestId('row-label').first()).toBeHidden();
  });
});

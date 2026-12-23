import { expect, test, type Locator, type Page } from '@playwright/test';
import { logIn } from './login.js';
import { addDishes, openProposedMenu } from './seed.js';

const slot = (page: Page, day: number, meal: 'lunch' | 'dinner') =>
  page.locator(`[data-testid="slot"][data-day="${day}"][data-meal="${meal}"]`);
const mealName = (cell: Locator) => cell.getByTestId('meal-name');

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('not visible');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Brings both into view first: a scroll between the two readings would shift the first. */
async function reveal(...locators: Locator[]) {
  for (const locator of locators) await locator.scrollIntoViewIfNeeded();
}

/** A finger: real touch events through the browser, which turns them into pointer events. */
async function touchDrag(page: Page, from: Locator, to: Locator) {
  await reveal(from, to);
  const client = await page.context().newCDPSession(page);
  const start = await center(from);
  const end = await center(to);
  const point = (x: number, y: number) => [{ x, y }];
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: point(start.x, start.y),
  });
  for (let step = 1; step <= 10; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(
        start.x + ((end.x - start.x) * step) / 10,
        start.y + ((end.y - start.y) * step) / 10,
      ),
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function mouseDrag(page: Page, from: Locator, to: Locator) {
  await reveal(from, to);
  const start = await center(from);
  const end = await center(to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 10 });
  await page.mouse.up();
}

async function names(page: Page, cells: [number, 'lunch' | 'dinner'][]) {
  return Promise.all(cells.map(([day, meal]) => mealName(slot(page, day, meal)).innerText()));
}

test.beforeEach(async ({ page }) => {
  await logIn(page);
  await addDishes(page);
  await openProposedMenu(page);
});

async function swapByDragging(
  page: Page,
  drag: (page: Page, from: Locator, to: Locator) => Promise<void>,
) {
  const [first, second] = await names(page, [
    [0, 'lunch'],
    [1, 'lunch'],
  ]);
  // The swap shows at once and is saved after: wait for the save, or the reload aborts it.
  const saved = page.waitForResponse(
    (response) => response.url().endsWith('/swap') && response.request().method() === 'POST',
  );
  await drag(page, slot(page, 0, 'lunch').getByTestId('handle'), slot(page, 1, 'lunch'));
  await expect(mealName(slot(page, 0, 'lunch'))).toHaveText(second);
  await expect(mealName(slot(page, 1, 'lunch'))).toHaveText(first);
  expect((await saved).ok()).toBe(true);
  // Saved: the swap is still there after a reload
  await page.reload();
  await expect(mealName(slot(page, 0, 'lunch'))).toHaveText(second);
}

test.describe('with a mouse', () => {
  test('dragging a handle onto another slot swaps the two meals', async ({ page }) => {
    await swapByDragging(page, mouseDrag);
  });

  test('releasing outside a slot changes nothing', async ({ page }) => {
    const before = await names(page, [
      [0, 'lunch'],
      [1, 'lunch'],
    ]);
    const handle = slot(page, 0, 'lunch').getByTestId('handle');
    await reveal(handle);
    const start = await center(handle);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(2, 2, { steps: 5 });
    await page.mouse.up();
    expect(
      await names(page, [
        [0, 'lunch'],
        [1, 'lunch'],
      ]),
    ).toEqual(before);
  });

  test('ReplaceMeal has no swipe: the arrow keys and the big buttons do the work', async ({
    page,
  }) => {
    await slot(page, 0, 'dinner').locator('[data-action="open-slot"]').click();
    await page.getByRole('button', { name: 'Remplacer', exact: true }).click();
    const counter = page.getByTestId('counter');
    await expect(counter).toContainText('Candidat 1 sur');
    // A drag of the card with the mouse does not pass the candidate
    const card = page.getByTestId('candidate');
    await mouseDragOnCard(page, card);
    await expect(counter).toContainText('Candidat 1 sur');
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toContainText('Candidat 2 sur');
    const candidate = await card.locator('h3').innerText();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('candidate')).toHaveCount(0);
    await expect(mealName(slot(page, 0, 'dinner'))).toHaveText(candidate);
  });
});

async function mouseDragOnCard(page: Page, card: Locator) {
  const start = await center(card);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 200, start.y, { steps: 8 });
  await page.mouse.up();
}

test.describe('with a finger on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('dragging a handle onto another slot swaps the two meals', async ({ page }) => {
    await swapByDragging(page, touchDrag);
  });

  test('a touch that starts outside the handle scrolls the page instead of moving a meal', async ({
    page,
  }) => {
    const before = await names(page, [
      [0, 'lunch'],
      [1, 'lunch'],
    ]);
    const cell = slot(page, 0, 'lunch').locator('[data-action="open-slot"]');
    await reveal(cell);
    const from = await center(cell);
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: from.x, y: from.y + 40 }],
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(
      await names(page, [
        [0, 'lunch'],
        [1, 'lunch'],
      ]),
    ).toEqual(before);
  });

  test('swiping the candidate right keeps it, left passes to the next', async ({ page }) => {
    await slot(page, 0, 'dinner').locator('[data-action="open-slot"]').click();
    await page.getByRole('button', { name: 'Remplacer', exact: true }).click();
    const counter = page.getByTestId('counter');
    await expect(counter).toContainText('Candidat 1 sur');
    const card = page.getByTestId('candidate');
    const client = await page.context().newCDPSession(page);
    const swipe = async (dx: number) => {
      const start = await center(card);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      for (let step = 1; step <= 8; step++) {
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: start.x + (dx * step) / 8, y: start.y }],
        });
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(-200);
    await expect(counter).toContainText('Candidat 2 sur');
    const candidate = await card.locator('h3').innerText();
    await swipe(200);
    await expect(page.getByTestId('candidate')).toHaveCount(0);
    await expect(mealName(slot(page, 0, 'dinner'))).toHaveText(candidate);
  });
});

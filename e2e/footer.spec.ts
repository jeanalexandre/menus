import { expect, test, type Page } from '@playwright/test';
import { logIn } from './login.js';

const credit = "Fait avec l'usine";
const sections = ['/livre', '/menu', '/courses', '/reglages'];

function footer(page: Page) {
  return page.getByRole('contentinfo');
}

test('the login screen shows the credit in its page footer', async ({ page }) => {
  await page.goto('/connexion');
  await expect(footer(page)).toHaveText(credit);
  await expect(footer(page).getByRole('link')).toHaveCount(0);
  await expect(footer(page).getByRole('button')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 } });

  test('the credit follows the content and stays clear of the bottom bar', async ({ page }) => {
    await logIn(page);
    for (const path of sections) {
      await page.goto(path);
      await expect(footer(page)).toHaveText(credit);
      // The screen loads its content after the shell renders the footer: scroll again until the
      // page has stopped growing, or the scroll lands above content that arrives later.
      await expect(async () => {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await expect(footer(page)).toBeInViewport({ timeout: 500 });
      }).toPass();
      const credits = await footer(page).boundingBox();
      const nav = await page.getByRole('navigation', { name: 'Sections' }).boundingBox();
      expect(credits!.y + credits!.height, path).toBeLessThanOrEqual(nav!.y);
    }
  });
});

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the credit sits under the content, in the main column', async ({ page }) => {
    await logIn(page);
    for (const path of sections) {
      await page.goto(path);
      await expect(footer(page)).toHaveText(credit);
      const credits = (await footer(page).boundingBox())!;
      const main = (await page.getByRole('main').boundingBox())!;
      expect(credits.y, path).toBeGreaterThanOrEqual(main.y + main.height);
      expect(credits.x, path).toBeGreaterThanOrEqual(main.x);
      expect(credits.x + credits.width, path).toBeLessThanOrEqual(main.x + main.width + 1);
    }
  });
});

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pages, watchErrors, noOverflow, hydrated } from './helpers';

const shots = process.env.SHOTS_DIR;

test('every page fits 375 and 390 wide phones without errors', async ({ page }) => {
  const errors = watchErrors(page);
  for (const width of [375, 390]) {
    await page.setViewportSize({ width, height: 812 });
    for (const { path, h1 } of pages) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      expect(await noOverflow(page), `${path} at ${width}`).toBe(true);
    }
  }
  expect(errors).toEqual([]);
});

test('the mobile story is static and the feed swipes inside the phone', async ({ page }) => {
  await page.goto('/');
  await hydrated(page, '.story');
  await expect(page.locator('.story')).not.toHaveAttribute('data-chapter', /.*/);
  const feed = page.getByRole('group', { name: /Lesson 1 of 4/ });
  await expect(feed).toHaveAttribute('tabindex', '0');
  await feed.evaluate((el) => el.scrollTo({ top: el.clientHeight, behavior: 'instant' }));
  await expect(page.locator('.feed-count')).toContainText('2');
  await expect(page.getByRole('group', { name: /Lesson 2 of 4/ })).toBeVisible();
  await page.getByRole('button', { name: 'Previous lesson' }).click();
  await expect(page.locator('.feed-count')).toContainText('1');
});

test('the mobile menu opens and closes with Escape', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Support' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('the tour scrolls sideways and the landing page passes axe on a phone', async ({ page }) => {
  await page.goto('/#inside');
  const list = page.locator('.tour-list');
  expect(await list.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await page.goto('/');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

test('screenshots of every page at 390 wide', async ({ page }) => {
  test.skip(!shots, 'Set SHOTS_DIR to save screenshots');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { path } of pages) {
    await page.goto(path);
    await page.evaluate(async () => {
      // Scroll through once so lazy images load before the full-page capture.
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
    const name = path === '/' ? 'home' : path.slice(1);
    await page.screenshot({ path: `${shots}/mobile-390-${name}.png`, fullPage: true });
  }
});

import { test } from '@playwright/test';
import { pages, scrollStory, hydrated } from './helpers';

/** Review screenshots, only when SHOTS_DIR is set: `SHOTS_DIR=… npx playwright test shots`. */
const dir = process.env.SHOTS_DIR;
test.skip(!dir, 'Set SHOTS_DIR to save screenshots');

test('desktop screenshots of every page and each story chapter', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  await hydrated(page, '.story');
  for (const [i, f] of [0, 0.2, 0.5, 0.95].entries()) {
    await scrollStory(page, f);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}/desktop-1440-story-${i}.png` });
  }
  for (const id of ['practice', 'inside', 'app-limits', 'your-data', 'get-wyllex']) {
    await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), id);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${dir}/desktop-1440-section-${id}.png` });
  }
  for (const { path } of pages.slice(1)) {
    await page.goto(path);
    await page.screenshot({ path: `${dir}/desktop-1440-${path.slice(1)}.png`, fullPage: true });
  }
  await page.goto('/not-a-real-page');
  await page.screenshot({ path: `${dir}/desktop-1440-404.png` });
});

import { test } from '@playwright/test';

const dir = process.env.SHOTS_DIR;
test.skip(!dir, 'Set SHOTS_DIR to save screenshots');

test('screenshots of the launch state', async ({ page }) => {
  // The real badge is Apple's remote image; tests run offline, so a same-size stand-in is drawn.
  await page.route('https://tools.applemarketingtools.com/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="250" height="83"><rect width="250" height="83" rx="14"/><text x="125" y="50" fill="#fff" font-family="sans-serif" font-size="20" text-anchor="middle">App Store badge</text></svg>',
    }),
  );
  await page.goto('/');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${dir}/desktop-1440-store-hero.png` });
  await page.evaluate(() => document.getElementById('get-wyllex')!.scrollIntoView());
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/desktop-1440-store-get.png` });
});

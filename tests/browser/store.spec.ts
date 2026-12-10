import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchErrors } from './helpers';

/** This project runs against dist-store, built with test App Store values (playwright.config.ts). */
const id = '1234567890';
const url = `https://apps.apple.com/gb/app/wyllex/id${id}`;

test.beforeEach(async ({ page }) => {
  // Apple's badge is a remote image; serve a stand-in so the test needs no network.
  await page.route('https://tools.applemarketingtools.com/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="250" height="83"><rect width="250" height="83" rx="12"/></svg>',
    }),
  );
});

test('with an App Store link, the badge, banner and copy switch to launch', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute(
    'content',
    `app-id=${id}`,
  );
  const badges = page.getByRole('link', { name: 'Download on the App Store' });
  await expect(badges.first()).toBeVisible();
  for (const badge of await badges.all()) {
    await expect(badge).toHaveAttribute('href', url);
    const img = badge.locator('img');
    await expect(img).toHaveAttribute('src', /tools\.applemarketingtools\.com/);
    await expect(img).toHaveAttribute('alt', 'Download on the App Store');
  }
  await expect(page.locator('[data-store="soon"]')).toHaveCount(0);
  await expect(page.getByText('Coming soon to the App Store')).toHaveCount(0);
  await expect(page.locator('#get-wyllex form')).toHaveCount(0);
  await expect(page.locator('.nav-cta')).toHaveAttribute('href', url);
  const app = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((els) =>
      els
        .map((el) => JSON.parse(el.textContent || '{}'))
        .find((d) => d['@type'] === 'SoftwareApplication'),
    );
  expect(app.installUrl).toBe(url);
  expect(app.offers).toBeUndefined();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('the Smart App Banner is on every page', async ({ page }) => {
  for (const path of ['/privacy', '/support', '/subscription-terms']) {
    await page.goto(path);
    await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute(
      'content',
      `app-id=${id}`,
    );
  }
});

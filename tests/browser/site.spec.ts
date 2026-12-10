import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pages, watchErrors, noOverflow, scrollStory, hydrated } from './helpers';

test('every page loads with metadata, one h1 and no console errors', async ({ page }) => {
  const errors = watchErrors(page);
  for (const { path, h1 } of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://wyllex.com${path}`,
    );
    expect((await page.title()).length).toBeGreaterThan(5);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description!.length).toBeGreaterThan(50);
    expect(description!.length).toBeLessThan(170);
    for (const name of ['og:title', 'og:description', 'og:url', 'og:image'])
      await expect(page.locator(`meta[property="${name}"]`)).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    expect(await noOverflow(page), path).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('every page passes axe WCAG 2.2 AA checks', async ({ page }) => {
  for (const path of [...pages.map((p) => p.path), '/not-a-real-page']) {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations, path).toEqual([]);
  }
});

test('before launch there is no App Store link, only the coming-soon state', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-store="soon"]').first()).toBeVisible();
  await expect(page.getByText('Coming soon to the App Store').first()).toBeVisible();
  await expect(page.locator('[data-store="live"]')).toHaveCount(0);
  await expect(page.locator('a[href*="apps.apple.com"]')).toHaveCount(0);
  await expect(page.locator('img[src*="applemarketingtools"]')).toHaveCount(0);
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveCount(0);
  await expect(page.locator('a[href="#"], a[href=""], a:not([href])')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Join the waitlist' }).first()).toBeVisible();
  await expect(page.locator('#get-wyllex form')).toBeAttached();
});

test('structured data is truthful', async ({ page }) => {
  await page.goto('/');
  const data = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((els) => els.map((el) => JSON.parse(el.textContent || '{}')));
  const types = data.map((d) => d['@type']);
  expect(types).toEqual(expect.arrayContaining(['Organization', 'SoftwareApplication']));
  const app = data.find((d) => d['@type'] === 'SoftwareApplication');
  expect(app.operatingSystem).toBe('iOS, iPadOS');
  // No invented ratings or prices, and no install link before launch.
  for (const key of ['aggregateRating', 'review', 'offers', 'installUrl'])
    expect(app[key]).toBeUndefined();
  await page.goto('/support');
  const faq = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((els) =>
      els.map((el) => JSON.parse(el.textContent || '{}')).find((d) => d['@type'] === 'FAQPage'),
    );
  expect(faq.mainEntity.length).toBe(await page.locator('.faq summary').count());
  expect(JSON.stringify(faq)).not.toContain('<a');
});

test('the story moves through its chapters and the feed with the page scroll', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const story = page.locator('.story');
  await expect(story).toHaveAttribute('data-chapter', '0');
  await expect(page.locator('.story-phone')).toBeInViewport();
  await scrollStory(page, 0.2);
  await expect(story).toHaveAttribute('data-chapter', '1');
  await expect(page.getByRole('heading', { name: 'One idea, about a minute.' })).toBeVisible();
  await scrollStory(page, 0.5);
  await expect(story).toHaveAttribute('data-chapter', '2');
  await scrollStory(page, 0.95);
  await expect(story).toHaveAttribute('data-chapter', '3');
  await expect(page.locator('.feed-count')).toContainText('4');
  await expect(page.locator('.story-phone')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('the feed plays only the active lesson and its controls work', async ({ page }) => {
  await page.goto('/');
  await hydrated(page, '.story');
  const active = page.locator('.reel-slide:not([inert]) video');
  await expect(active).toHaveCount(1);
  await expect
    .poll(() => active.evaluate((v: HTMLVideoElement) => !v.paused), { timeout: 10000 })
    .toBe(true);
  expect(
    await page
      .locator('.reel-slide[inert] video')
      .evaluateAll((vs) => vs.every((v) => (v as HTMLVideoElement).paused)),
  ).toBe(true);
  await page.getByRole('button', { name: 'Pause lesson preview' }).click();
  await expect.poll(() => active.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await page.getByRole('button', { name: 'Next lesson' }).click();
  await expect(page.locator('.feed-count')).toContainText('2');
  await expect(page.locator('.reel-slide:not([inert]) .reel-title')).toContainText(
    'Why Enforce a Contract?',
  );
  await expect(page.locator('.footnotes')).toContainText('English contract law');
});

test('the lesson sheets open, report and close with Escape', async ({ page }) => {
  await page.goto('/');
  await hydrated(page, '.story');
  const opener = page.getByRole('button', { name: /AI-generated, not legal advice/ });
  await opener.click();
  const sheet = page.getByRole('dialog', { name: 'Sources' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('England and Wales');
  await expect(sheet).toContainText('CC BY-SA 4.0');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
  await page.getByRole('button', { name: 'More' }).click();
  const report = page.getByRole('dialog', { name: 'Report a problem' });
  await report.getByRole('button', { name: 'Inaccurate' }).click();
  await expect(report.getByRole('status')).toContainText('nothing was sent');
  await report.getByRole('button', { name: 'Done' }).click();
  await expect(report).toBeHidden();
});

test('the mastery ladder only climbs on right answers', async ({ page }) => {
  await page.goto('/#practice');
  await hydrated(page, '.ladder');
  const current = page.locator('.ladder-rungs [aria-current="step"]');
  await expect(current).toContainText('Not started');
  await page.getByRole('button', { name: 'Watch the lesson' }).click();
  await expect(current).toContainText('Introduced');
  await page.getByRole('button', { name: 'Watch the lesson again' }).click();
  await expect(current).toContainText('Introduced');
  await page.getByRole('button', { name: '1688' }).click();
  await expect(page.locator('.ladder-feedback')).toContainText('Not quite');
  await expect(current).toContainText('Introduced');
  await page.getByRole('button', { name: '1708' }).click();
  await expect(current).toContainText('Practising');
  await page.getByRole('button', { name: 'The monarch’s formal approval of a bill' }).click();
  await page.getByRole('button', { name: 'The Scottish Militia Bill' }).click();
  await expect(current).toContainText('Mastered');
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(current).toContainText('Not started');
});

test('a flashcard flips and each grade shows its FSRS interval', async ({ page }) => {
  await page.goto('/#practice');
  await hydrated(page, '.cards');
  await expect(page.locator('.cards-count')).toHaveText('Card 1 of 3');
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expect(page.locator('.card-flip')).toHaveAttribute('data-revealed', /.*/);
  await expect(page.getByText('Queen Anne, in 1708')).toBeVisible();
  await page.getByRole('button', { name: 'Good, next review in 3 days' }).click();
  await expect(page.locator('.cards-result')).toHaveText('Good: this card comes back in 3 days.');
  await expect(page.locator('.cards-count')).toHaveText('Card 2 of 3');
  await expect(page.getByRole('button', { name: 'Show answer' })).toBeFocused();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: 'Again, next review in 1 min' }).click();
  await expect(page.locator('.cards-result')).toContainText('1 min');
});

test('App Limits shows the shield when the day runs out', async ({ page }) => {
  await page.goto('/#app-limits');
  await hydrated(page, '.limits-demo');
  await page.getByRole('radio', { name: '15 min' }).check();
  await expect(page.getByRole('radio', { name: '15 min' })).toBeChecked();
  await page.getByRole('button', { name: 'Run the day' }).click();
  const shield = page.getByRole('dialog', { name: 'Limit reached' });
  await expect(shield).toBeVisible({ timeout: 5000 });
  await expect(shield).toContainText('15 min a day');
  await expect(shield.getByRole('button', { name: 'OK' })).toBeFocused();
  await shield.getByRole('button', { name: 'OK' }).click();
  await expect(shield).toBeHidden();
});

test('reduced motion gives a static story with nothing playing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = watchErrors(page);
  await page.goto('/');
  await hydrated(page, '.story');
  const story = page.locator('.story');
  await expect(story).not.toHaveAttribute('data-chapter', /.*/);
  const height = await story.evaluate((el) => el.getBoundingClientRect().height);
  expect(height).toBeLessThan(page.viewportSize()!.height * 3.2);
  for (const title of [
    'One idea, about a minute.',
    'Every lesson shows its working.',
    'Seven ways to explain a rule.',
  ])
    await expect(page.getByRole('heading', { name: title })).toBeAttached();
  await expect(page.getByRole('button', { name: 'Play lesson preview' })).toBeVisible();
  expect(
    await page
      .locator('.reel video')
      .evaluateAll((vs) => vs.every((v) => (v as HTMLVideoElement).paused)),
  ).toBe(true);
  await page.goto('/#app-limits');
  await hydrated(page, '.limits-demo');
  await page.getByRole('button', { name: 'Run the day' }).click();
  await expect(page.getByRole('dialog', { name: 'Limit reached' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('videos are lazy, muted and captioned', async ({ page, request }) => {
  // As served, no video preloads; only one on screen starts loading once it plays.
  // Four lesson videos in the story, three silent app recordings in the tour.
  const html = await (await request.get('/')).text();
  expect(html.match(/<video/g)).toHaveLength(7);
  expect(html.match(/preload="none"/g)).toHaveLength(7);
  await page.goto('/');
  await hydrated(page, '.story');
  const videos = page.locator('video');
  await expect(videos).toHaveCount(7);
  for (const v of await page.locator('.reel-slide[inert] video').all())
    await expect(v).toHaveAttribute('preload', 'none');
  for (const v of await videos.all()) {
    await expect(v).toHaveAttribute('poster', /\.webp$/);
    expect(
      await v.evaluate((el: HTMLVideoElement) => el.muted && el.hasAttribute('playsinline')),
    ).toBe(true);
    await expect(v).toHaveAttribute('aria-label', /.+/);
  }
  // Lessons have speech, so captions; the app recordings have no sound track at all.
  for (const v of await page.locator('.reel video').all())
    await expect(v.locator('track[kind="captions"]')).toHaveCount(1);
  await expect(page.locator('.tour video')).toHaveCount(3);
});

test('the tour recordings play on screen and pause with the toggle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#inside');
  const toggle = page.locator('.tour [data-motion-toggle]');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveText('Pause previews');
  const first = page.locator('.tour video').first();
  // The phone floats, so it is never "stable" for Playwright's own scrolling.
  await first.evaluate((v) => v.scrollIntoView({ block: 'center' }));
  await expect.poll(() => first.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);
  await toggle.click();
  await expect(toggle).toHaveText('Play previews');
  await expect.poll(() => first.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  // The phones stand at an angle, turned in 3D.
  const transform = await page
    .locator('.tour .phone')
    .first()
    .evaluate((el) => getComputedStyle(el).transform);
  expect(transform).toMatch(/^matrix3d/);
});

test('under reduced motion the tour starts paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#inside');
  await expect(page.locator('.tour [data-motion-toggle]')).toHaveText('Play previews');
  const first = page.locator('.tour video').first();
  await first.evaluate((v) => v.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  expect(await first.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});

test('waitlist validates and shows loading, success and duplicate states', async ({ page }) => {
  await page.goto('/#get-wyllex');
  await hydrated(page, '.waitlist-form');
  await page.getByRole('button', { name: 'Get early access' }).click();
  await expect(
    page.getByText('Enter a valid email address, such as you@university.ac.uk.'),
  ).toBeVisible();
  let duplicate = false;
  await page.route('**/api/waitlist', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.fulfill({
      status: duplicate ? 200 : 201,
      contentType: 'application/json',
      body: JSON.stringify({ status: duplicate ? 'duplicate' : 'joined' }),
    });
  });
  await page.getByLabel('Your email', { exact: true }).fill('student@example.com');
  await page.getByLabel('University').fill('University of York');
  await page.getByRole('button', { name: 'Get early access' }).click();
  await expect(page.getByRole('button', { name: 'Saving your place…' })).toBeVisible();
  await expect(page.locator('.form-success')).toContainText('You’re on the list.');
  duplicate = true;
  await page.getByRole('button', { name: 'Use a different email' }).click();
  await page.getByLabel('Your email', { exact: true }).fill('student@example.com');
  await page.getByRole('button', { name: 'Get early access' }).click();
  await expect(page.locator('.form-success')).toContainText('You’re already on the list.');
});

test('unconfigured waitlist gives an honest recoverable error', async ({ page }) => {
  await page.goto('/#get-wyllex');
  await hydrated(page, '.waitlist-form');
  await page.getByLabel('Your email', { exact: true }).fill('student@example.com');
  await page.getByRole('button', { name: 'Get early access' }).click();
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await expect(page.getByRole('button', { name: 'Get early access' })).toBeEnabled();
});

test('keyboard users reach the main controls with a visible focus ring', async ({
  page,
  browserName,
}) => {
  // Safari only tabs to links with its "Press Tab to highlight each item" setting.
  test.skip(browserName === 'webkit', 'WebKit skips links when tabbing by default');
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const seen: string[] = [];
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const style = getComputedStyle(el);
      return {
        name: el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || el.tagName,
        ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      };
    });
    expect(info.ring, info.name).toBe(true);
    seen.push(info.name);
  }
  expect(seen.some((n) => n.startsWith('Join the waitlist'))).toBe(true);
  expect(seen).toContain('Next lesson');
});

test('links, SEO files and the error page resolve', async ({ page, request }) => {
  const internal = new Set<string>();
  for (const { path } of pages) {
    await page.goto(path);
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
    for (const href of hrefs) {
      if (href.startsWith('/')) internal.add(href);
      if (href.startsWith('#'))
        expect(await page.locator(href).count(), `${path} ${href}`).toBeGreaterThan(0);
    }
  }
  for (const href of internal) {
    const url = new URL(href, 'https://wyllex.com');
    expect((await request.get(url.pathname)).status(), href).toBe(200);
    if (url.hash) {
      await page.goto(url.pathname);
      expect(await page.locator(url.hash).count(), href).toBeGreaterThan(0);
    }
  }
  await page.goto('/');
  const footer = page.locator('footer');
  for (const name of [
    'Privacy Policy',
    'Privacy Choices',
    'Terms of Service',
    'Subscription Terms',
    'Support',
    'Contact',
    'Delete your account',
  ])
    await expect(footer.getByRole('link', { name, exact: true })).toBeVisible();
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://wyllex.com/sitemap-index.xml');
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  for (const { path } of pages) expect(sitemap).toContain(`<loc>https://wyllex.com${path}</loc>`);
  for (const path of ['/og.png', '/favicon.svg', '/.well-known/apple-app-site-association'])
    expect((await request.get(path)).status(), path).toBe(200);
  const response = await page.goto('/not-a-real-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'No case to answer.' })).toBeVisible();
});

test('content and the email fallback work without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    ignoreHTTPSErrors: true,
    baseURL: 'https://localhost:8788',
  });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Law worth scrolling.');
  await expect(page.getByRole('heading', { name: 'Seven ways to explain a rule.' })).toBeVisible();
  await expect(page.getByText('Watching isn’t knowing.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'hello@wyllex.com' })).toBeVisible();
  await page.goto('/support');
  await page.getByText('How do I delete my account?').click();
  await expect(page.getByText('type DELETE')).toBeVisible();
  await context.close();
});

import type { Page } from '@playwright/test';

export const pages = [
  { path: '/', h1: 'Law worth scrolling.' },
  { path: '/privacy', h1: 'Privacy Policy' },
  { path: '/terms', h1: 'Terms of Service' },
  { path: '/subscription-terms', h1: 'Subscription Terms' },
  { path: '/privacy-choices', h1: 'Privacy Choices' },
  { path: '/delete-account', h1: 'Delete your account' },
  { path: '/support', h1: 'Support' },
  { path: '/contact', h1: 'Contact' },
];

/** Collects console errors and uncaught exceptions for the life of the page. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

export const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** Scrolls the page to a fraction of the pinned story. */
export const scrollStory = (page: Page, fraction: number) =>
  page.evaluate((f) => {
    const s = document.querySelector<HTMLElement>('.story')!;
    window.scrollTo({ top: s.offsetTop + (s.offsetHeight - innerHeight) * f, behavior: 'instant' });
  }, fraction);

/**
 * Waits until the React island holding `selector` has hydrated. Server-rendered buttons are
 * visible before that, but do nothing until React takes over.
 */
export async function hydrated(page: Page, selector: string) {
  // The island may use display: contents, so scroll its parent rather than wait for a box.
  await page
    .locator(selector)
    .first()
    .evaluate((el) => (el.closest('section') ?? el).scrollIntoView());
  await page.locator(`astro-island:not([ssr]) ${selector}`).first().waitFor({ state: 'attached' });
}

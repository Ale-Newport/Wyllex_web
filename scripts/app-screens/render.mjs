// Renders screens.html into public/media/app/*.webp (603 × 1311, the iPhone 6.3" ratio 1206:2622).
// Usage: node scripts/app-screens/render.mjs   (needs `npx playwright install chromium` once)
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../public/media/app');
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 3, viewport: { width: 2200, height: 1000 } });
await page.goto(`file://${path.join(here, 'screens.html')}`);
await page.evaluate(() => globalThis.document.fonts.ready);
for (const id of ['reels', 'study', 'create', 'profile', 'applimits']) {
  const png = await page.locator(`#${id}`).screenshot();
  await sharp(png).resize(603, 1311).webp({ quality: 82 }).toFile(path.join(out, `${id}.webp`));
  console.log(`${id}.webp`);
}
await browser.close();

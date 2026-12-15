# Release validation

Validated locally on 29 September 2026 against the production build and the Cloudflare Pages HTTPS emulator. This is a record of observed results, not a guarantee of production performance or a legal/accessibility certification.

## Build and code quality

- `npm install` completed; npm reported zero known vulnerabilities.
- `npm run lint`: Astro/TypeScript and ESLint passed with no errors, warnings, or hints.
- `npm test`: 25 tests passed. Coverage includes input normalization, size bounds, origin checks, HTTP responses, provider failures, duplicate signup, optional email, and consent-gated analytics.
- `npm run build`: all four HTML pages, robots and sitemap generated successfully.
- No unfinished TODOs, external stock assets, or privileged browser credentials.

## Browser checks

`npm run test:e2e`: 27 tests passed across Chromium, Firefox and WebKit.

Checks cover all nine product chapters, browser console errors, navigation, keyboard subject selection, form validation/loading/success/duplicate/error states, responsive layouts, reduced motion, no-JavaScript content, internal links, metadata, social assets, and the 404 page. Automated axe checks found no WCAG A/AA violations on `/`, `/privacy` or `/terms` in these runs.

Responsive coverage includes 320 × 568, 375 × 667, 390 × 844, 768 × 1024 and desktop. Manual visual review covered the hero and product sequence, the phone frame, subject explorer, supporting sections, waitlist, footer and both legal pages. Real iOS Safari, VoiceOver and physical-device scrolling remain useful release checks; WebKit engine tests are not a substitute for every real device.

## Lighthouse — initial visual release

Lighthouse 13.5.0, mobile simulated throttling, local HTTPS Pages server, 29 September 2026:

| Category       | Score |
| -------------- | ----: |
| Performance    |    97 |
| Accessibility  |   100 |
| Best practices |   100 |
| SEO            |   100 |

First contentful paint: **1.2 s**. Largest contentful paint: **2.6 s**. Total blocking time: **0 ms**. Cumulative layout shift: **0**.

The font optimization uses self-hosted Latin WOFF2 files, explicit preloads, and no embedded font data URLs, preserving the production CSP. The initial headline renders without a fade. Recheck Lighthouse on the real domain after deployment; latency, hardware, consented analytics and configured services affect results.

## Service and deployment boundaries

Browser tests use mocked providers for successful and duplicate signups and email; the real Pages Function's missing-configuration response was exercised in each browser.

**Neon migration (15 December 2026).** The real Function ran in the Pages emulator against an isolated Neon branch: signup (201), case-variant duplicate (`duplicate`), malformed email (400) and cross-origin request (403) behaved as designed. `waitlist_writer` could insert but was denied SELECT, DELETE, supplying `id` and CREATE TABLE; a non-TLS connection was refused by Neon. After more than 5 minutes idle (scale to zero) a signup took 0.76 s end to end, then 0.03 s warm. The Supabase backup (`db_cluster-08-10-2026`) held one `waitlist` row, no Auth users or identities, no Storage buckets or objects and no webhooks; the row was restored first into a throwaway branch and then into production with identical content (sorted-row MD5 match, ids and timestamps preserved).

After each database change, verify a real signup and case-insensitive duplicate on production (see [SETUP](SETUP.md#database-neon)). If enabled, verify Resend delivery and PostHog consent with the real projects. Provision the Cloudflare Pages project, attach the domain, set the www redirect and confirm HTTPS. The [configuration guide](SETUP.md) contains the complete setup and founder/legal confirmation checklist.

The npm override replaces `undici@7.29.0` with 7.29.1 to avoid the advisory reported by the initially resolved version. It targets that exact dependency version so npm 10 (Cloudflare's Node 22 build environment) and npm 11 apply the same override, without affecting other major versions of `undici`. Re-evaluate this override with future Wrangler upgrades.

## Forest identity update

The redesign was checked again with `npm run check` and the Chromium, WebKit and Firefox suite. The tests now additionally verify that focusing a chapter cannot scroll the sticky stage internally, and that the creation CTA fits inside the phone screen. Manual review covered the new forest/paper identity, folded-W logo, animated offer scene, notes-to-reel screen and mobile waitlist. The Lighthouse numbers above are from the initial visual release, not a fresh measurement of this redesign.

## App Store launch redesign — 10 December 2026

Checked locally against the production build in the Cloudflare Pages HTTPS emulator. No Lighthouse run was made for this release; measure it on the real domain after deployment.

- `npm run check`: Astro check 0 errors, warnings or hints; ESLint clean; 34 unit tests passed (4 files: waitlist Function, analytics consent, App Store settings, FSRS intervals); 9 pages built.
- `npx playwright test`: 56 passed, 4 skipped (the 3 screenshot tests, which run only with `SHOTS_DIR`, and the keyboard tab-order test in WebKit, whose default settings skip links when tabbing). Projects:
  - **chromium, webkit, firefox** (1440 × 900, 1280 × 800, 1366 × 768): every page with metadata, one h1 and no console errors; axe WCAG 2.0/2.1/2.2 A and AA on all 8 pages and the 404; the coming-soon state (no App Store link, no `#` links, no Smart App Banner); truthful JSON-LD (no ratings or offers; FAQPage matches the visible FAQ); the pinned story's chapters and feed following the page scroll; only the visible lesson playing, pause and next; the Sources and Report sheets with Escape and focus return; the mastery ladder; flashcard grading with FSRS intervals; the App Limits shield; reduced motion (static story, nothing playing); lazy, muted, captioned videos; waitlist validation, loading, success, duplicate and unconfigured states; keyboard focus rings; every internal link and anchor, the sitemap, robots, the AASA file and the 404; content and the email fallback without JavaScript.
  - **mobile** (iPhone 13 profile): every page at 375 and 390 wide with no horizontal overflow; the static story and swiping the feed inside the phone; the menu; the sideways tour; axe on the landing page.
  - **store**: a second build with test App Store values (`1234567890`): Apple's badge linked to the listing, the Smart App Banner on every page, “Get the app” in the header, no waitlist form, `installUrl` in the app data, axe clean. Apple's badge image is stubbed in tests because they run offline.
- `impeccable detect`: no findings. A Web Interface Guidelines review led to `color-scheme`, per-page `theme-color`, `touch-action`, `overscroll-behavior` on the feed, sheets and tour, `spellcheck` off on the email field, and `translate="no"` on the wordmark.
- Manual review of desktop (1440) and phone (390) screenshots of every page, each story chapter and the launch state.

Not tested here: real iPhone Safari and VoiceOver, the real App Store badge request (no network in the test environment), and the live waitlist, analytics and email providers.

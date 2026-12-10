# Wyllex configuration and deployment

[Back to the project overview](../README.md). Run commands from the repository root.

## Environment variables

| Variable                   | Required     | Where                              | Purpose                                                        |
| -------------------------- | ------------ | ---------------------------------- | -------------------------------------------------------------- |
| `PUBLIC_SUPABASE_URL`      | For signup   | Pages runtime / `.dev.vars`        | Supabase project URL                                           |
| `PUBLIC_SUPABASE_ANON_KEY` | For signup   | Pages runtime / `.dev.vars`        | Public **publishable** key (`sb_publishable_…`); legacy anon JWT also supported; RLS applies |
| `PUBLIC_POSTHOG_KEY`       | No           | Build / `.env`                     | PostHog project token; empty disables analytics and consent UI |
| `PUBLIC_POSTHOG_HOST`      | With PostHog | Build / `.env`                     | Ingestion host; default `https://eu.i.posthog.com`             |
| `PUBLIC_APP_STORE_URL`     | At launch    | Build / `.env`                     | App Store listing (`https://apps.apple.com/…`); shows Apple's badge instead of “Coming soon” |
| `PUBLIC_APP_STORE_ID`      | At launch    | Build / `.env`                     | Numeric App Store ID; adds the Smart App Banner and, alone, builds the listing URL |
| `RESEND_API_KEY`           | No           | Pages runtime secret / `.dev.vars` | Optional signup confirmation email                             |
| `RESEND_FROM_EMAIL`        | With Resend  | Pages runtime / `.dev.vars`        | Verified sender; defaults to brand contact in site config      |

The Supabase variables keep the requested `PUBLIC_` names but signup uses them from the Function. `PUBLIC_SUPABASE_ANON_KEY` accepts the recommended publishable key or a legacy anon JWT; both use the low-privilege anon role and RLS. Publishable keys are sent only in the `apikey` header, not as bearer JWTs. **Never use a service-role or `sb_secret_` key**, put Resend credentials in a public-prefixed variable, or commit environment files.

Missing Supabase settings yield HTTP 503 and a friendly retry/contact message. Missing PostHog means zero analytics requests. Missing Resend means signups still work, without a confirmation email.

## Supabase

1. Create a Supabase project, preferably in the region selected for your data policy.
2. Apply `supabase/migrations/202609290001_waitlist.sql` in the SQL editor. Alternatively, link the project with the Supabase CLI and run `supabase db push`.
3. In Supabase **Settings → API Keys → Publishable and secret API keys**, copy the public **Publishable key**. Set it as `PUBLIC_SUPABASE_ANON_KEY` and the project URL as `PUBLIC_SUPABASE_URL` in the Pages production runtime environment. Do not use `service_role` or `sb_secret_` keys. Redeploy after changing bindings.
4. Verify the migration's RLS policies and privileges before launch.
5. Submit an address you control on a staging deployment. Verify one row, then submit its uppercase variant and verify the duplicate response and unchanged row count.
6. Using the anon key, verify SELECT, UPDATE and DELETE are denied. Never grant public SELECT to make an insert response work.

### Schema and security

`waitlist` contains `id` (UUID), normalized unique `email`, optional `university`, server-generated `created_at`, referring hostname, and three UTM labels. Email normalization and a database uniqueness constraint prevent case-variant duplicates. Field-length checks also apply in SQL. The browser and Function both validate email.

RLS is enabled. Anonymous users can INSERT only the six visitor-controlled columns; they cannot supply IDs or timestamps. There are no anonymous SELECT, UPDATE or DELETE grants/policies. The API uses `Prefer: return=minimal` so it never needs to read subscribers. There is no security-definer function and no privileged credential.

The Function checks same-origin requests, JSON content, a bounded 4 KB body, input lengths, and a hidden honeypot. It distinguishes unique-constraint conflicts from other failures and does not reveal database error details. An explicit duplicate response necessarily discloses whether a submitted address is already registered; no list or subscriber details are readable.

This remains an intentionally public signup endpoint. RLS is not bot protection, and the anonymous Supabase insert endpoint can be called directly by anyone who knows the project credentials. Configure sensible Cloudflare rate limiting for `/api/waitlist` and monitor Supabase usage. For sustained abuse, add server-verified Turnstile and move insertion behind a private database function/role; that is a separate infrastructure change. Do not solve abuse by exposing a privileged key.

Administrative access, exports, correction and deletion happen through the Supabase dashboard. Deletion requests should be verified against the signup address. Backups follow the provider retention policy.

## Cloudflare Pages deployment

Connect this Git repository to a **Pages** project named `wyllex`, or create it with `npx wrangler pages project create wyllex`. Select the production branch you intend to ship.

| Setting             | Value                         |
| ------------------- | ----------------------------- |
| Framework           | Astro                         |
| Root directory      | Repository root               |
| Build command       | `npm run build`               |
| Build output        | `dist`                        |
| Node version        | `22` (via `.node-version`)    |
| Functions directory | `functions` (auto-discovered) |

`wrangler.toml` supplies the Pages name, output directory and compatibility date. Add runtime values and secrets in the Pages project's settings for **Production** and separately for **Preview**. Add public PostHog/App Store variables to the build environment, then rebuild. Preview deployments should use a separate Supabase project or leave signup disabled.

For CLI deployment, authenticate with Wrangler, then run `npm run deploy`. Wrangler uploads `dist` and compiles `functions/` from this repository. Do **not** drag and drop only the static `dist` folder into an upload that omits Pages Functions. The shipped `_routes.json` routes only `/api/*` through Functions; the marketing pages stay static.

### Custom domain: wyllex.com

1. Add `wyllex.com` as a Pages custom domain. For an apex domain, manage its zone/nameservers in Cloudflare and follow Pages' DNS setup.
2. Add `www.wyllex.com` as well so both hostnames have a valid TLS certificate and reach the project.
3. In the domain's **Rules → Redirect Rules**, add a single permanent redirect:
   - Match expression: `(http.host eq "www.wyllex.com")`
   - Dynamic destination: `concat("https://wyllex.com", http.request.uri.path)`
   - Status: **301**
   - Preserve query string: **on**
4. Enable **Always Use HTTPS** and verify both HTTP hostnames redirect to HTTPS. Keep TLS in Full (strict) where an origin is relevant. Pages manages its own certificates.
5. Confirm `/`, `/privacy`, `/terms`, `/support`, `/delete-account`, `/robots.txt`, `/sitemap-index.xml` and `/og.png` resolve on the apex; confirm `www` preserves path and query on redirect.

Host-based redirects must be configured at the zone. Cloudflare Pages `_redirects` accepts relative source paths and cannot express this host condition. The checked-in file documents this intentionally; it contains no invalid absolute-source rule. Security headers include HSTS, a restrictive permissions policy, anti-framing and CSP. Because HSTS includes subdomains, confirm every active Wyllex subdomain supports HTTPS before public launch.

## PostHog and consent

Set the project key and ingestion host, then rebuild. Only explicit events are captured:

`page_view`, `hero_cta_clicked`, `scroll_demo_started`, `scroll_demo_completed`, `demo_used` (with `demo`: `mastery`, `flashcard` or `app_limits`), `app_store_clicked`, `waitlist_started`, `waitlist_joined`.

There is no PostHog SDK, autocapture, session replay, persistent analytics ID, or email/university collection. A small typed client sends events to PostHog's public ingestion API **after consent**. A random page-session identifier exists only in memory. Only the pathname is sent, never query strings; location enrichment and person-profile creation are disabled. The consent choice is stored locally; “Website analytics choice” in the footer and the button on `/privacy-choices` reopen it. DNT and GPC disable collection even if consent was previously accepted.

The default CSP permits EU/US PostHog ingestion domains. For a self-hosted PostHog host, also add its exact HTTPS origin to `connect-src` in `public/_headers`. Do not use a wildcard for every domain. Verify the browser sends no analytics request before consent, sends the intended events after acceptance, and stops after withdrawal. Configure the project's retention period and confirm it matches the policy before launch.

## Resend confirmation email

Optional: verify the sender domain in Resend, configure SPF/DKIM as instructed by Resend, then add `RESEND_API_KEY` as a **Pages secret** and `RESEND_FROM_EMAIL` as a verified sender address. The default is derived from the brand contact.

Only a newly inserted signup triggers an email. Delivery runs through `waitUntil`; a delivery failure does not undo a successfully saved signup. Duplicate signups do not trigger another email. No subscriber details or provider response bodies are logged. The confirmation includes a reply-to address and instructions to leave the list. No marketing campaign is sent automatically. Process unsubscribe requests before any later mailing.

## App Store launch

Until the app is live, leave `PUBLIC_APP_STORE_URL` and `PUBLIC_APP_STORE_ID` empty. Every call to action then reads “Coming soon to the App Store” (no link) next to the waitlist, and nothing points at a store page.

On launch day, set both in the Pages **build** environment (Production) and redeploy:

- `PUBLIC_APP_STORE_URL`: the listing, for example `https://apps.apple.com/gb/app/wyllex/id1234567890`. Only `https://apps.apple.com` or `itunes.apple.com` URLs are accepted.
- `PUBLIC_APP_STORE_ID`: the numeric ID from that URL. It adds `<meta name="apple-itunes-app">`, so Safari on iPhone shows the Smart App Banner.

The site then shows Apple's official, unaltered “Download on the App Store” badge (loaded from `tools.applemarketingtools.com`, which the CSP allows in `img-src`), the header button becomes “Get the app”, the waitlist form is removed, and the SoftwareApplication data gains `installUrl`. `src/lib/appStore.ts` validates both values; an invalid value is ignored rather than producing a broken link. `npx playwright test --project=store` checks this state against a build made with test values.

## Editing the content

- **`src/config/site.ts`**: name, domain, contact addresses, App Store settings, analytics/Supabase public settings and legal metadata (`operator`, `address`, `effective`, `jurisdiction`, `minimumAge`). The legal pages read these values.
- **`src/lib/lessons.ts`**: the four lessons in the feed: title, module, jurisdiction, source and licence, and narration. Media files and their sizes are in [docs/media.md](media.md).
- **`src/components/story/Story.tsx`**: the hero and the three story chapters, the scroll pacing (`chapterStarts`, `lessonStarts`) and the GSAP ScrollTrigger set-up. `PINNED_QUERY` must match the pinned media query in `global.css`.
- **`src/components/story/ReelFeed.tsx`**: the Reels tab drawn in iOS points (one point is 1/402 of the screen width), its sheets and lazy video playback.
- **`src/components/demos/`**: mastery ladder, flashcards (intervals from `src/lib/fsrs.ts`) and the App Limits demo.
- **`src/pages/*.astro`**: landing page and the legal, support and contact pages, laid out by `src/layouts/DocLayout.astro`.
- **`src/styles/global.css`**: tokens, type, every component and the responsive and reduced-motion layouts.
- **`src/config/brand.json`**, **`src/components/ui/BrandMark.tsx`** and **`scripts/generate-og.mjs`**: the W mark and social artwork. Run `npm run assets` after changing them.
- **`functions/api/waitlist.ts`**: server-only signup and confirmation delivery.

Do not insert fake store URLs, ratings, prices or social handles.

## Accessibility and performance

Semantic landmarks, a skip link, visible focus rings, labelled controls, live regions for demo results and form states, and a reduced-motion alternative are implemented. With reduced motion, or on screens under 960 × 600, the story is a normal static page: nothing is pinned, and no video plays until the visitor presses play. Lesson clips are muted, captioned (burned in plus a WebVTT track), described by their narration for screen readers, and have a pause button. All content is server-rendered and readable without JavaScript. Fonts are self-hosted and preloaded. Videos use `preload="none"` and only the visible lesson loads; images carry dimensions and load lazily below the fold. GSAP and ScrollTrigger load only on large screens that allow motion.

The test suite covers Chromium, WebKit and Firefox, an iPhone profile at 375 and 390 wide, every page, both App Store states, reduced motion, keyboard focus, no-JavaScript content, metadata, structured data, links, the 404 page and axe WCAG 2.2 AA checks on every page. Automated checks complement visual inspection; they do not certify full accessibility. Test with VoiceOver on a real iPhone before launch.

See [release validation](validation.md) for the recorded results.

## Founder decisions to confirm before public launch

These are operational and legal confirmations, not unfinished interface work:

- Confirm the legal name of the operator and a postal address. The legal pages name **Wyllex** with **England and Wales** as governing law; set `site.legal.address` in `src/config/site.ts` and the address appears on the Privacy Policy, Terms and Contact pages. Apple's terms expect the developer's address to be available to users.
- Activate and monitor **support@wyllex.com** and **hello@wyllex.com**. The Privacy Policy promises a reply to rights requests within one month and explains email deletion requests.
- Have counsel review the Privacy Policy, Terms of Service, Subscription Terms, Privacy Choices and Delete your account pages (all effective 10 December 2026) for the launch markets. No legal-compliance certification is claimed.
- App Limits is in the iOS app (branch `claude/wyllex-web-ios-redesign-a79beb`), but it can reach the App Store only once Apple grants the Family Controls (Distribution) entitlement. The site, Privacy Policy, Terms and Support pages describe it (Screen Time, on-device data, opaque tokens). If the first release goes out without it, remove the App Limits section from `src/pages/index.astro`, the header link and those passages.
- Confirm the app settings the policy relies on: Sentry with PII, screenshots and request data off; PostHog off by default with no session replay; RevenueCat device-identifier collection off; OpenAI and Gemini paid-API terms; Supabase in eu-west-1.
- Keep the waitlist retention promise: details deleted up to 12 months after public launch.

## Deployment checklist

- [ ] `npm install`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e` pass.
- [ ] Review desktop/mobile, the full story, reduced motion and every page.
- [ ] On launch day, set `PUBLIC_APP_STORE_URL` and `PUBLIC_APP_STORE_ID`, rebuild, and check the badge and Smart App Banner on an iPhone.
- [ ] Apply Supabase migration; configure runtime URL and anon key; verify one real signup and duplicate in staging.
- [ ] Verify anonymous records cannot be listed, modified or deleted.
- [ ] Configure rate limiting and monitor signup errors.
- [ ] Verify sender DNS and confirmation delivery if using Resend.
- [ ] Verify consent behavior with your own PostHog key if using analytics.
- [ ] Complete founder/legal confirmations and activate contact mailbox.
- [ ] Deploy the repository with its Pages Functions, not just a static upload.
- [ ] Attach apex and www domains, enable the 301 Redirect Rule and HTTPS.
- [ ] Check production headers, social preview, sitemap and Lighthouse after deployment.

Provider credentials, account provisioning, DNS changes and real email delivery cannot be validated until the founder supplies/configures those services. The implementation fails gracefully when they are absent.

## Source references

Deployment follows [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/get-started/) and [Wrangler Pages configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/). Database access follows [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security). Consent handling is informed by the [ICO's visitor privacy approach](https://ico.org.uk/global/privacy-notice/visitors-to-our-website/). These references do not replace a review of Wyllex's actual operations.

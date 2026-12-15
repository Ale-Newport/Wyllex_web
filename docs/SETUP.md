# Wyllex configuration and deployment

[Back to the project overview](../README.md). Run commands from the repository root.

## Environment variables

| Variable                   | Required     | Where                              | Purpose                                                        |
| -------------------------- | ------------ | ---------------------------------- | -------------------------------------------------------------- |
| `DATABASE_URL`             | For signup   | Pages runtime **secret** / `.dev.vars` | Neon connection string for the insert-only `waitlist_writer` role (pooled host, `sslmode=require`) |
| `PUBLIC_POSTHOG_KEY`       | No           | Build / `.env`                     | PostHog project token; empty disables analytics and consent UI |
| `PUBLIC_POSTHOG_HOST`      | With PostHog | Build / `.env`                     | Ingestion host; default `https://eu.i.posthog.com`             |
| `PUBLIC_APP_STORE_URL`     | At launch    | Build / `.env`                     | App Store listing (`https://apps.apple.com/…`); shows Apple's badge instead of “Coming soon” |
| `PUBLIC_APP_STORE_ID`      | At launch    | Build / `.env`                     | Numeric App Store ID; adds the Smart App Banner and, alone, builds the listing URL |
| `RESEND_API_KEY`           | No           | Pages runtime secret / `.dev.vars` | Optional signup confirmation email                             |
| `RESEND_FROM_EMAIL`        | With Resend  | Pages runtime / `.dev.vars`        | Verified sender; defaults to brand contact in site config      |

`DATABASE_URL` is server-only: the Pages Function reads it, the browser never sees it, and it has no `PUBLIC_` prefix. It must use the `waitlist_writer` role, **never** `neondb_owner`. Do not put Resend credentials in a public-prefixed variable or commit environment files.

Missing `DATABASE_URL` yields HTTP 503 and a friendly retry/contact message. Missing PostHog means zero analytics requests. Missing Resend means signups still work, without a confirmation email.

## Database (Neon)

The waitlist lives in Neon (Free plan): project **`wyllex-web`** (`restless-rice-59401662`), region **AWS London (`aws-eu-west-2`)**, branch `production`, database `wyllex`, PostgreSQL 18. It moved from the Supabase project `wyllex-web` (organization *Alejandro*) on 15 December 2026; that project has since been deleted. The iOS app's Supabase project `wyllex` (organization *Wyllex*, Pro) is separate and is not used by this website.

Tooling: `npx neon@latest auth` signs the CLI in through the browser; `npx neon@latest plugins --agent claude-code` adds Neon's official MCP server and skills to Claude Code.

1. Owner connection (admin only, never deployed):
   `OWNER_URL=$(npx neon@latest connection-string production --project-id restless-rice-59401662 --database-name wyllex --role-name neondb_owner)`
2. Schema: `psql "$OWNER_URL" -v ON_ERROR_STOP=1 -f db/migrations/0001_waitlist.sql` (idempotent).
3. Website credential: `OWNER_URL=… scripts/neon/create-writer.sh wyllex` enables login for `waitlist_writer` with a new random password and writes its pooled connection string to the Pages production secret `DATABASE_URL`, without printing it. Run it again to rotate the password, then redeploy.
4. Verify on a deployment: submit an address you control, then its uppercase variant (expect `duplicate`), and check the row count with the owner connection.

### Cost and idle behaviour

Free plan: 100 CU-hours per project per month, 1 GB storage per project, 5 GB egress per month; Neon does not pause Free projects for inactivity. The compute is capped at 0.25 CU and scales to zero after 5 minutes idle; the next signup wakes it automatically (a cold start adds well under a second or two). The Function uses the HTTP driver (`@neondatabase/serverless`), so there are no pooled or persistent connections, no keep-alive pings and no cron jobs. If a quota is ever exhausted, Neon suspends the compute until the next month (signups return the 502 retry message); nothing is billed. Free has no spending alerts; check usage at console.neon.tech → project → **Monitoring**.

### Schema and security

`waitlist` contains `id` (UUID), normalized unique `email`, optional `university`, server-generated `created_at`, referring hostname, and three UTM labels. Email normalization and a database uniqueness constraint prevent case-variant duplicates. Field-length checks also apply in SQL. The browser and Function both validate email.

`waitlist_writer` has `USAGE` on `public` and column-level `INSERT` on the six visitor-controlled columns only. It cannot supply IDs or timestamps, read, update or delete subscribers, or create objects; it is not a member of `neon_superuser`. RLS is enabled with an insert-only policy as a second barrier. Neon rejects non-TLS connections, and the Function refuses a connection string without `sslmode=require`. Queries are parameterised; the role has a 5 s statement timeout and a connection limit of 20.

The Function checks same-origin requests, JSON content, a bounded 4 KB body, input lengths, and a hidden honeypot. It maps unique violations (`23505`) to `duplicate` and does not reveal database error details. An explicit duplicate response necessarily discloses whether a submitted address is already registered; no list or subscriber details are readable.

This remains an intentionally public signup endpoint. Configure sensible Cloudflare rate limiting for `/api/waitlist`. For sustained abuse, add server-verified Turnstile. Unlike the Supabase setup, there is no public database API: the only way to write is through the Function.

Administrative access, exports, correction and deletion use the owner connection (`psql`) or the Neon console SQL editor. Deletion requests should be verified against the signup address. Free includes 6 hours of instant restore history and one manual snapshot; take a `pg_dump` before risky changes.

### Backups and recovery

- **Instant restore (6 h):** `npx neon@latest branches restore production ^self@<ISO timestamp> --project-id restless-rice-59401662` undoes a bad change made in the last 6 hours.
- **Snapshot:** `post-migration-2026-12-15` (Free allows one manual snapshot; it does not expire). Restore with `npx neon@latest snapshots restore post-migration-2026-12-15 --project-id restless-rice-59401662`.
- **Off-site copy:** `../wyllex_web_backups/` (outside the repo, owner-only permissions) holds the original Supabase backup and the post-migration Neon export, with a README explaining how to restore. Refresh it before risky changes: `PGTZ=UTC psql "$OWNER_URL" -c "\\copy public.waitlist to 'waitlist.csv' csv header"`.
- **Code rollback:** redeploy an earlier commit from the Cloudflare Pages dashboard; the database is unaffected.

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

`wrangler.toml` supplies the Pages name, output directory and compatibility date. Add runtime values and secrets in the Pages project's settings for **Production** and separately for **Preview**. Add public PostHog/App Store variables to the build environment, then rebuild. Preview deployments leave signup disabled (no `DATABASE_URL`); to test, use a Neon branch and `.dev.vars` locally.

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
- Confirm the app settings the policy relies on: Sentry with PII, screenshots and request data off; PostHog off by default with no session replay; RevenueCat device-identifier collection off; OpenAI and Gemini paid-API terms; Supabase in eu-west-1 (app); Neon in London (website waitlist).
- Keep the waitlist retention promise: details deleted up to 12 months after public launch.

## Deployment checklist

- [ ] `npm install`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e` pass.
- [ ] Review desktop/mobile, the full story, reduced motion and every page.
- [ ] On launch day, set `PUBLIC_APP_STORE_URL` and `PUBLIC_APP_STORE_ID`, rebuild, and check the badge and Smart App Banner on an iPhone.
- [x] Apply the Neon migration; set `DATABASE_URL` via `scripts/neon/create-writer.sh`; verify one real signup and duplicate.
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

Deployment follows [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/get-started/) and [Wrangler Pages configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/). Database access follows [Neon's serverless driver](https://neon.com/docs/serverless/serverless-driver) and [Neon roles](https://neon.com/docs/manage/roles). Consent handling is informed by the [ICO's visitor privacy approach](https://ico.org.uk/global/privacy-notice/visitors-to-our-website/). These references do not replace a review of Wyllex's actual operations.

# Wyllex

### Law worth scrolling.

The website for Wyllex, a learning app for Law students on iPhone and iPad. A live phone plays real Wyllex lessons as the page scrolls, with footnotes explaining what each control does, followed by hands-on practice demos, the other app tabs, App Limits, how your data is handled, and the App Store or waitlist call to action. It also hosts the app's Privacy Policy, Terms, Subscription Terms, Support and account-deletion pages.

**Astro · React · TypeScript · Tailwind CSS · GSAP · Cloudflare Pages**

[Visit wyllex.com](https://wyllex.com) · [Run locally](#run-locally) · [Configuration and deployment](docs/SETUP.md)

![Wyllex live website with its forest-green identity and interactive phone preview](docs/images/wyllex.jpg)

*The previous design, captured in October 2026. The App Store launch redesign replaces it.*

## The experience

- **The annotated lesson:** a pinned, scroll-linked story (GSAP ScrollTrigger) where the page scroll swipes a Reels feed of four real lesson clips. Numbered marks on the phone point to notes in the margin: captions and transcript, Report a problem, and the sources label. On phones and with reduced motion it becomes a static page, and the feed swipes inside the phone.
- **Practice you can try:** a mastery ladder (watching only reaches Introduced; right answers climb) and flashcards you flip and grade, showing the app's FSRS intervals.
- **App Limits:** pick a limit, run the day, and see the Screen Time shield.
- **Launch-ready:** Apple's official badge once `PUBLIC_APP_STORE_URL` is set, “Coming soon to the App Store” and the waitlist until then, and the Smart App Banner with `PUBLIC_APP_STORE_ID`.
- **The legal and help pages the App Store needs:** Privacy Policy, Privacy Choices, Terms of Service, Subscription Terms, Support (FAQ), Contact and Delete your account, all effective 10 December 2026.
- **The forest identity:** deep forest, paper and mint, the folded W, Manrope, DM Sans and Literata italic for the margin notes.

No stats, ratings or testimonials appear on the site; app screens are labelled as showing sample study data.

## Run locally

Requires **Node.js 22.12+** and npm. No service credentials are needed to explore the visual experience.

```bash
git clone https://github.com/Ale-Newport/Wyllex_web.git
cd Wyllex_web
npm ci
npm run dev
```

Open **[localhost:4321](http://localhost:4321)**. Scroll through the story and try the demos. Stop the server with `Ctrl+C`.

Astro's development server renders the website but does not execute Cloudflare Pages Functions. The signup flow needs the Cloudflare emulator and a configured `DATABASE_URL`; an unconfigured signup shows a recoverable error instead of a false success.

### Preview the full waitlist flow

```bash
cp .env.example .dev.vars
# Set DATABASE_URL in .dev.vars to a Neon branch, never production (docs/SETUP.md).
npm run build
npm run pages:dev
```

The Pages emulator serves **https://localhost:8788** with a local development certificate. The [setup guide](docs/SETUP.md) covers the database migration, configuration, optional email and analytics, and deployment. No credentials are committed.

## Architecture

```mermaid
flowchart LR
    Astro[Astro pages] --> React[Interactive React islands]
    Visitor[Visitor] --> Astro
    Visitor --> Function[Pages waitlist Function]
    Function --> Database[Neon Postgres waitlist]
    Function -. optional .-> Email[Resend confirmation]
```

Static pages carry the content and metadata; React islands provide the story and feed, the practice and App Limits demos, and the waitlist. A small Pages Function handles signup validation and database writes. Analytics and email are optional integrations.

| Path | Purpose |
| --- | --- |
| `src/pages/` | Landing page, legal, support and contact pages, robots and 404 |
| `src/components/story/` | The pinned story and the Reels feed |
| `src/components/demos/` | Mastery ladder, flashcards and App Limits |
| `src/components/ui/` | Header, footer, App Store call to action, consent banner |
| `src/config/` + `src/lib/` | Site settings, lessons, App Store and FSRS helpers, analytics |
| `src/styles/global.css` | Tokens, typography, components and responsive layouts |
| `public/media/` | Lesson clips, posters, captions and app screens ([media guide](docs/media.md)) |
| `functions/api/waitlist.ts` | Signup endpoint |
| `db/migrations/` + `scripts/neon/` | Neon waitlist schema, insert-only role and credential script |
| `public/` | Brand exports, social artwork and hosting headers |

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local visual preview |
| `npm run build` | Generate the production site in `dist/` |
| `npm run preview` | Serve the static build without the signup Function |
| `npm run pages:dev` | Run the Cloudflare Pages emulator |
| `npm run check` | Lint, unit tests and build |
| `npm run test:e2e` | Browser checks against the built site and emulator |
| `npm run assets` | Regenerate brand and social artwork |
| `npm run screens` | Render the earlier composed app screens into `public/media/app/` (they are simulator captures now) |

Before running browser tests, build the site and install the browsers with `npx playwright install chromium firefox webkit`. Playwright also builds a second copy into `dist-store/` with test App Store values to check the launch state. Set `SHOTS_DIR=/some/folder` to save review screenshots of every page. Test setup and the release validation record are in [docs/validation.md](docs/validation.md).

The App Store launch redesign was checked on **10 December 2026**: see [release validation](docs/validation.md).

## Further reading

[Brand system](docs/brand.md) · [Site media](docs/media.md) · [Service configuration and deployment](docs/SETUP.md) · [Release validation](docs/validation.md)

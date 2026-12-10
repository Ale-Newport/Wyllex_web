# Site media

[Back to the project overview](../README.md). Every image and clip on the landing page lives in `public/media/` under a stable name, so a file can be replaced without touching code. Keep the names, sizes and formats below.

## App screens: `public/media/app/`

| File             | Shown                                                  | Today                            |
| ---------------- | ------------------------------------------------------ | -------------------------------- |
| `study.mp4`      | Tour, Study phone: slow scroll to the activity chart and back | 10.3 s, 377 KB, iPhone 18 Pro |
| `create.mp4`     | Tour, Create phone: start a video lesson, choose two topics | 12.1 s, 260 KB, iPhone 18 Pro |
| `profile.mp4`    | Tour, Profile phone: scroll past App Limits to Privacy and back | 10.8 s, 516 KB, iPhone 18 Pro |
| `study.webp`     | Poster of `study.mp4`, and the still under reduced motion | first frame, 33 KB            |
| `create.webp`    | Poster of `create.mp4`                                 | first frame, 30 KB               |
| `profile.webp`   | Poster of `profile.mp4`                                | first frame, 31 KB               |
| `reels.webp`     | Not on the page yet; reserved for the Reels tab        | Simulator capture, iPhone 18 Pro Max |
| `applimits.webp` | App Limits demo, under the shield                      | Simulator capture, iPhone Air    |

- **Ratio:** 1206 : 2622 (iPhone 6.3-inch portrait). Other iPhone portrait captures work if cropped to this ratio; the phone frame uses `object-fit: cover`.
- **Recordings:** H.264 MP4, 590 × 1282, 30 fps, no audio track, 8 to 12 s, under about 600 KB, `+faststart`. They loop, so start and end on the same screen where you can (scroll down and back up). They load only when on screen and stop when scrolled away or paused with the tour's “Pause previews” button (`src/lib/phoneMotion.ts`).
- **Posters and stills:** WebP, 603 × 1311 px, quality about 82, the recording's first frame. Keep each under about 120 KB.
- **Content:** real app screens with sample study data. The tour caption says “App screens recorded with sample study data”; keep that true. Do not show a real person's email or name.

The current files were made on 10 December 2026 from the Debug build against the local stack, with a preview (no-account) student, sample modules and seeded progress, on an iPhone 18 Pro simulator with the status bar set to 9:41 (`xcrun simctl status_bar booted override --time 9:41`):

```bash
xcrun simctl io booted recordVideo --codec h264 --force study-raw.mp4   # Ctrl-C to stop
ffmpeg -i study-raw.mp4 -vf "fps=30,scale=590:-2:flags=lanczos" -an -c:v libx264 -profile:v high \
  -pix_fmt yuv420p -preset slow -crf 27 -movflags +faststart public/media/app/study.mp4
xcrun simctl io booted screenshot study.png
magick study.png -resize 603x1311! -quality 82 public/media/app/study.webp
```

Simulator recordings only write frames when the screen changes, so keep `fps=30` before any `trim`. The Create clip is three trimmed pieces of one recording joined with `concat`, to cut out the waits between taps. The interim compositions the stills replaced can still be rendered with `npm run screens` (needs `npx playwright install chromium`).

## Lesson clips: `public/media/lessons/`

Each lesson has four files sharing a slug: `lesson-<slug>.mp4`, `.webp` (poster), `.vtt` (captions). The slugs and lesson details are in `src/lib/lessons.ts`.

| Slug          | Lesson                                      | Clip      | Video  | Poster |
| ------------- | ------------------------------------------- | --------- | -----: | -----: |
| `royal-assent`| Royal Assent in England and Wales           | 10.1 s    | 290 KB | 28 KB  |
| `why-enforce` | Why Enforce a Contract?                     | 9.8 s     | 366 KB | 29 KB  |
| `equity`      | How Equity Broadened Contract Cancellation  | 7.6 s     | 109 KB | 19 KB  |
| `damages`     | Which Losses Does English Law Cover?        | 8.9 s     | 239 KB | 36 KB  |

They are the opening seconds of real Wyllex lessons from the production library (`~/.wyllex/prod/aivideo-library`), made in December 2026.

- **Video:** H.264 MP4, 720 × 1280, 30 fps, no audio track, 6 to 12 s, at most 1.5 MB, `+faststart`. The clips loop muted, so cut on a frame that reads as a pause. Example:

  ```bash
  ffmpeg -ss 0.3 -i lesson.mp4 -t 10 -an -vf "scale=720:1280,fps=30" \
    -c:v libx264 -profile:v high -crf 22 -tune animation -pix_fmt yuv420p \
    -movflags +faststart public/media/lessons/lesson-<slug>.mp4
  ```

- **Poster:** WebP, 720 × 1280, a frame with the lesson's key visual (the current posters use a frame near the end of the clip). Shown before the clip loads and under reduced motion.
- **Captions:** WebVTT trimmed to the clip, with times starting at zero. The lesson's captions are also burned into the picture.
- **Lesson details:** title, module, jurisdiction, source article and licence, and the narration text used for the transcript and screen readers, in `src/lib/lessons.ts`. Keep them matched to the clip.

Videos load lazily: each has `preload="none"`, and only the lesson on screen loads and plays, once the phone is in view. With reduced motion, nothing plays until the visitor presses play.

## App Store badge

The badge is Apple's official artwork, loaded unaltered from `tools.applemarketingtools.com` when `PUBLIC_APP_STORE_URL` or `PUBLIC_APP_STORE_ID` is set (see `src/lib/appStore.ts`). To self-host it instead, download the official badge from Apple's [App Store marketing guidelines](https://developer.apple.com/app-store/marketing/guidelines/), save it unaltered as `public/media/app-store-badge.svg`, point `appStoreBadge.src` at it, and remove the Apple host from `img-src` in `public/_headers`.

## Social image

`public/og.png` (1200 × 630) is generated by `npm run assets` from `scripts/generate-og.mjs`.

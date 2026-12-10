# Wyllex visual identity

The primary brand colour is **forest green, #073E33**, with deep forest **#062F28**, paper **#F4F2EB**, and a restrained mint accent **#B8E3CE**. The product UI uses dark native chrome around lighter editorial lesson scenes.

## The folded W

The original vector mark combines the two descents of a W with a lifted terminal that suggests a turning page. It works as a single-colour symbol at favicon scale and as a quiet outline in the background of the product story. There are no stock icons or font glyphs in the mark.

- Geometry and asset palette: `src/config/brand.json`.
- Inline UI mark: `src/components/ui/BrandMark.tsx`.
- Web appearance: tokens and components in `src/styles/global.css`.
- Exported files: `public/brand-mark.svg`, `public/brand-mark.png`, `public/brand-lockup.svg`, and `public/favicon.svg`.
- Social artwork: `public/og.svg` and `public/og.png`.

Run `npm run assets` to regenerate all exported brand files. The standalone lockup uses an Arial fallback for portability; the live website wordmark uses the bundled Manrope font. Use the single-colour symbol in forest on paper, or paper/mint on forest. Keep clear space around the symbol, and do not stretch it.

## Type

Manrope (display, tight tracking), DM Sans (text) and Literata italic for the margin notes, the voice of the footnotes that explain the app. All three are self-hosted variable fonts (OFL) from Fontsource. The app's own screens use the system font, so the phone UI does too.

## The website, December 2026

The landing page is built around one idea, the annotated lesson: a real Wyllex lesson playing in a phone, with numbered marks on its controls and notes in the margin. Section grounds alternate deep forest, paper, forest, mint, paper and deep forest. There are no eyebrow labels, card grids, gradients or invented figures.

The phone's Reels tab is drawn from the iOS source (`ReelsView`, `ReelCell`, `SourcesSheet`, `ReportSheet` and the tab bar) at iOS point scale, with real copy: “AI-generated · not legal advice · see sources”, the four report reasons, and the review-queue note. Lesson clips are the opening seconds of real lessons from the production library. The Study, Create, Profile and App Limits screens are interim compositions with sample data until simulator captures replace them ([media](media.md)).

The iOS repository was read, never modified.

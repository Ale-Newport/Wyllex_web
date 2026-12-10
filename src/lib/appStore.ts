/**
 * App Store listing configuration. Both values are optional and come from the build environment:
 * - PUBLIC_APP_STORE_URL: the listing URL (https://apps.apple.com/...).
 * - PUBLIC_APP_STORE_ID: the numeric Apple ID, used for the Smart App Banner and as a URL fallback.
 * Anything that is not a well-formed Apple listing is ignored, so a typo can never ship a broken link.
 */
export interface AppStoreConfig {
  /** The listing URL, or null while Wyllex is not yet on the App Store. */
  url: string | null;
  /** The numeric App Store ID, or null. */
  id: string | null;
}

const ID = /^\d{6,12}$/;

export function resolveAppStore(rawUrl?: string | null, rawId?: string | null): AppStoreConfig {
  const id = rawId && ID.test(rawId.trim()) ? rawId.trim() : null;
  let url: string | null = null;
  if (rawUrl && rawUrl.trim()) {
    try {
      const parsed = new URL(rawUrl.trim());
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'apps.apple.com' || parsed.hostname === 'itunes.apple.com')
      )
        url = parsed.href;
    } catch {
      url = null;
    }
  }
  if (!url && id) url = `https://apps.apple.com/app/id${id}`;
  return { url, id };
}

/** Apple's official badge artwork, served by Apple's marketing tools (unaltered, as Apple requires). */
export const appStoreBadge = {
  src: 'https://tools.applemarketingtools.com/api/badges/download-on-the-app-store/black/en-us?size=250x83',
  width: 250,
  height: 83,
  alt: 'Download on the App Store',
} as const;

import { describe, expect, it } from 'vitest';
import { appStoreBadge, resolveAppStore } from '../src/lib/appStore';

describe('App Store configuration', () => {
  it('is empty until a listing is configured', () => {
    expect(resolveAppStore(undefined, undefined)).toEqual({ url: null, id: null });
    expect(resolveAppStore('', '  ')).toEqual({ url: null, id: null });
  });
  it('accepts an Apple listing URL', () => {
    expect(resolveAppStore('https://apps.apple.com/gb/app/wyllex/id1234567890', '')).toEqual({
      url: 'https://apps.apple.com/gb/app/wyllex/id1234567890',
      id: null,
    });
  });
  it('builds the listing URL from the App Store ID when no URL is set', () => {
    expect(resolveAppStore('', '1234567890')).toEqual({
      url: 'https://apps.apple.com/app/id1234567890',
      id: '1234567890',
    });
  });
  it('rejects links that are not an Apple listing, so no broken or placeholder link ships', () => {
    for (const bad of [
      '#',
      '/download',
      'http://apps.apple.com/app/id1',
      'https://example.com/app',
      'not a url',
    ])
      expect(resolveAppStore(bad, '').url).toBeNull();
    expect(resolveAppStore('', 'id123').id).toBeNull();
    expect(resolveAppStore('', '12').id).toBeNull();
  });
  it('uses Apple’s unaltered badge artwork', () => {
    expect(appStoreBadge.src).toMatch(
      /^https:\/\/tools\.applemarketingtools\.com\/api\/badges\/download-on-the-app-store\/black\//,
    );
    expect(appStoreBadge.alt).toBe('Download on the App Store');
  });
});

import { resolveAppStore } from '../lib/appStore';

/** Brand and public integration settings. Never add private credentials here. */
export const site = {
  name: 'Wyllex',
  domain: 'wyllex.com',
  url: 'https://wyllex.com',
  title: 'Wyllex — Law worth scrolling',
  description:
    'Short, narrated Law lessons built from your own university modules, with practice that proves you know it. For iPhone and iPad.',
  contactEmail: 'hello@wyllex.com',
  supportEmail: 'support@wyllex.com',
  appStore: resolveAppStore(
    import.meta.env?.PUBLIC_APP_STORE_URL,
    import.meta.env?.PUBLIC_APP_STORE_ID,
  ),
  socialLinks: [] as { label: string; url: string }[],
  posthog: {
    key: import.meta.env?.PUBLIC_POSTHOG_KEY || '',
    host: import.meta.env?.PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com',
  },
  supabase: {
    url: import.meta.env?.PUBLIC_SUPABASE_URL || '',
    anonKey: import.meta.env?.PUBLIC_SUPABASE_ANON_KEY || '',
  },
  legal: {
    /** The operator named on every legal page. Confirm the legal entity and address before launch. */
    operator: 'Wyllex',
    /** Postal address for legal notices. Empty until confirmed; the legal pages show it once set. */
    address: '',
    /** Effective date shared by the legal pages. */
    effective: '10 December 2026',
    effectiveISO: '2026-12-10',
    jurisdiction: 'England and Wales',
    minimumAge: 16,
  },
} as const;

export const primaryCta = site.appStore.url
  ? { href: site.appStore.url, label: 'Download on the App Store', short: 'Get the app' }
  : { href: '/#get-wyllex', label: 'Join the waitlist', short: 'Join the waitlist' };

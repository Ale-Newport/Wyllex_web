import { useEffect, useState } from 'react';
import { getConsent, setConsent, track, type AnalyticsEvent, type Consent } from '../../lib/analytics';

const clickEvents: AnalyticsEvent[] = ['hero_cta_clicked', 'app_store_clicked'];

export default function CookieConsent() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const privacySignal =
      navigator.doNotTrack === '1' ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
    if (privacySignal) {
      setConsent('rejected');
    } else {
      setOpen(getConsent() === null);
      track('page_view');
    }
    const show = () => setOpen(true);
    // Links marked data-track="…" report a click (only after consent; track() checks).
    const onClick = (event: MouseEvent) => {
      const el = (event.target as Element | null)?.closest<HTMLElement>('[data-track]');
      const name = el?.dataset.track as AnalyticsEvent | undefined;
      if (name && clickEvents.includes(name)) track(name);
    };
    window.addEventListener('wyllex:privacy-settings', show);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('wyllex:privacy-settings', show);
      document.removeEventListener('click', onClick);
    };
  }, []);
  function choose(choice: Consent) {
    setConsent(choice);
    if (choice === 'accepted') track('page_view');
    setOpen(false);
  }
  if (!open) return null;
  return (
    <aside className="cookie-banner" aria-label="Website analytics choice">
      <h2>A small choice. Yours to make.</h2>
      <p>
        May we count visits and demo use with privacy-friendly analytics? No ads, no session
        recordings, no profile of you. <a href="/privacy-choices">Privacy choices</a>
      </p>
      <div className="cookie-actions">
        <button type="button" onClick={() => choose('rejected')}>
          Essential only
        </button>
        <button type="button" onClick={() => choose('accepted')}>
          Allow analytics
        </button>
      </div>
    </aside>
  );
}

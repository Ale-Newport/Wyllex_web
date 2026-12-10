import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneScreenImage } from '../phone/Phone';
import { BrandMark } from '../ui/BrandMark';
import { track } from '../../lib/analytics';

const limits = [
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hr', minutes: 60 },
];

/**
 * App Limits, illustrated: choose a daily limit for apps picked in Apple's Screen Time picker,
 * run a day forward, and see the shield iOS shows when the time is up.
 */
export default function AppLimitsDemo() {
  const [limit, setLimit] = useState(1);
  const [state, setState] = useState<'idle' | 'running' | 'shielded'>('idle');
  const [reduced, setReduced] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const shieldButton = useRef<HTMLButtonElement>(null);
  const runButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(q.matches);
    return () => window.clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (state === 'shielded') shieldButton.current?.focus();
  }, [state]);

  function run() {
    track('demo_used', { demo: 'app_limits' });
    setState('running');
    timer.current = window.setTimeout(() => setState('shielded'), reduced ? 0 : 2200);
  }

  function close() {
    setState('idle');
    requestAnimationFrame(() => runButton.current?.focus());
  }

  return (
    <div className="limits-demo" data-state={state}>
      <div className="limits-controls">
        <fieldset className="limits-choice">
          <legend>Daily limit</legend>
          <div className="segmented">
            {limits.map((l, i) => (
              <label key={l.label}>
                <input
                  type="radio"
                  name="limit"
                  value={l.minutes}
                  checked={limit === i}
                  onChange={() => {
                    setLimit(i);
                    setState('idle');
                  }}
                />
                <span>{l.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="limits-tokens">
          <p className="limits-tokens-label">Apps you chose in Apple’s picker</p>
          <div className="limits-token-row">
            <span className="token" aria-hidden="true" />
            <span className="token" aria-hidden="true" />
            <span className="token" aria-hidden="true" />
            <span className="limits-token-note">
              Wyllex receives these as opaque tokens. It never learns their names.
            </span>
          </div>
        </div>
        <div className="limits-clock">
          <div className="limits-bar" aria-hidden="true">
            <i style={{ animationDuration: reduced ? '0ms' : '2200ms' }} />
          </div>
          <button
            type="button"
            className="button button-ink"
            onClick={run}
            disabled={state === 'running'}
            ref={runButton}
          >
            {state === 'running'
              ? `Using ${limits[limit].label}…`
              : state === 'shielded'
                ? 'Run the day again'
                : 'Run the day'}
          </button>
        </div>
        <p className="limits-status" role="status" aria-live="polite">
          {state === 'shielded'
            ? `Limit reached. iOS covers the chosen apps until tomorrow.`
            : state === 'running'
              ? 'The day goes by…'
              : ''}
        </p>
      </div>
      <div className="limits-device">
        <Phone className="limits-phone" motion={{ pose: [-12, 4, -1] }}>
          <PhoneScreenImage
            src="/media/app/applimits.webp"
            alt="The App Limits screen in Wyllex: a daily limit, three chosen apps shown only as icons, and a note that choices and usage stay on the iPhone."
          />
          <div className="shield" hidden={state !== 'shielded'} role="dialog" aria-label="Limit reached">
            <BrandMark size={44} />
            <p className="shield-title">Time’s up for today</p>
            <p className="shield-body">
              You limited this app to {limits[limit].label} a day in Wyllex.
            </p>
            <button type="button" ref={shieldButton} onClick={close}>
              OK
            </button>
          </div>
        </Phone>
        <p className="limits-caption">
          An illustration. On iPhone the shield is drawn by iOS Screen Time.
        </p>
      </div>
    </div>
  );
}

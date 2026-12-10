import { useEffect, useRef, useState } from 'react';
import { lessonMedia, lessons } from '../../lib/lessons';

type Sheet = 'sources' | 'transcript' | 'report' | null;

const tabs = [
  ['Reels', 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm4 6 5 3-5 3V9Z'],
  ['Study', 'M4 5.5C7 4 10 4 12 6c2-2 5-2 8-.5V19c-3-1.5-6-1.5-8 .5-2-2-5-2-8-.5V5.5ZM12 6v13.5'],
  ['Create', 'm12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16v4M17 18h4'],
  ['Profile', 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4 21c1-4.5 4.5-6 8-6s7 1.5 8 6'],
] as const;

const reportReasons = ['Inaccurate', 'Wrong jurisdiction', 'Outdated', 'Inappropriate'];

/**
 * The Reels tab as a working demo: real lessons in a vertical, snapping feed, with the app's
 * overlay (white glyphs, no labels; the ⓘ beside the module opens the notice and sources), and
 * its Sources, Transcript and Report sheets. Swipe or scroll inside the phone,
 * use the buttons beside it, or the arrow keys.
 */
export function ReelFeed({
  index,
  onIndex,
  playing,
  onPlayingChange,
  scrollable,
  reducedMotion,
}: {
  index: number;
  onIndex: (index: number) => void;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  /** False while page scroll drives the feed (pinned desktop story). */
  scrollable: boolean;
  reducedMotion: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const sheetRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [reported, setReported] = useState<string | null>(null);
  const [saved, setSaved] = useState<boolean[]>(() => lessons.map(() => false));
  const [useful, setUseful] = useState<boolean[]>(() => lessons.map(() => false));
  const lesson = lessons[index];

  // Play only the visible lesson, only while the phone is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.3,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    videos.current.forEach((video, i) => {
      if (!video) return;
      video.muted = true;
      if (i === index && playing && visible) {
        if (video.preload === 'none') video.preload = 'auto';
        video.play().catch(() => onPlayingChange(false));
      } else {
        video.pause();
        if (i !== index && video.currentTime > 0) video.currentTime = 0;
      }
    });
  }, [index, playing, visible, onPlayingChange]);

  // Keep the scroller on the chosen lesson when something outside the phone changes it.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const current = Math.round(el.scrollTop / el.clientHeight);
    if (current !== index)
      el.scrollTo({ top: index * el.clientHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
    setProgress(0);
    setSheet(null);
    setReported(null);
  }, [index, reducedMotion]);

  // Swiping inside the phone chooses the lesson.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = Math.round(el.scrollTop / el.clientHeight);
        if (next !== index && Math.abs(el.scrollTop - next * el.clientHeight) < 4) onIndex(next);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [index, onIndex]);

  useEffect(() => {
    if (sheet) sheetRef.current?.querySelector<HTMLElement>('h3')?.focus();
  }, [sheet]);

  function openSheet(next: Sheet, from: HTMLElement) {
    returnFocus.current = from;
    setSheet(next);
  }
  function closeSheet() {
    setSheet(null);
    requestAnimationFrame(() => returnFocus.current?.focus());
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape' && sheet) {
      event.stopPropagation();
      closeSheet();
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape closes a sheet opened inside
    <div
      className="reel"
      ref={root}
      onKeyDown={onKeyDown}
      data-sheet={sheet ?? undefined}
      data-playing={(playing && visible) || undefined}
    >
      <div className="reel-status" aria-hidden="true">
        <span>9:41</span>
        <span className="reel-status-icons">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="reel-picker" aria-hidden="true">
        For you
        <svg viewBox="0 0 24 24">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </div>
      <div
        className="reel-track"
        ref={track}
        data-scrollable={scrollable || undefined}
        // The feed is a scroll region; keyboard users need to reach it to scroll (axe: scrollable-region-focusable).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={scrollable ? 0 : -1}
        role="group"
        aria-roledescription="lesson feed"
        aria-label={`Lesson ${index + 1} of ${lessons.length}: ${lesson.title}`}
      >
        {lessons.map((item, i) => {
          const media = lessonMedia(item.slug);
          return (
            <article
              key={item.slug}
              className="reel-slide"
              style={{ '--poster': `url(${media.poster})` } as React.CSSProperties}
              aria-hidden={i !== index}
              inert={i !== index}
              data-active={i === index || undefined}
            >
              <video
                ref={(el) => {
                  videos.current[i] = el;
                }}
                className="reel-video"
                poster={media.poster}
                muted
                loop
                playsInline
                preload="none"
                width={720}
                height={1280}
                aria-label={`${item.title}. A muted preview with captions in the picture.`}
                aria-describedby={`narration-${item.slug}`}
                onTimeUpdate={(event) => {
                  if (i === index) {
                    const v = event.currentTarget;
                    setProgress(v.duration ? v.currentTime / v.duration : 0);
                  }
                }}
              >
                <source src={media.video} type="video/mp4" />
                <track kind="captions" src={media.captions} srcLang="en" label="English" />
              </video>
              <p className="sr-only" id={`narration-${item.slug}`}>
                Narration: {item.narration}
              </p>
              <div className="reel-info">
                <h3 className="reel-title">{item.title}</h3>
                <button
                  type="button"
                  className="reel-meta"
                  aria-label={`${item.module}. AI-generated, not legal advice. Show the notice and sources`}
                  onClick={(e) => openSheet('sources', e.currentTarget)}
                >
                  {item.module}
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v6M12 7.5v.5" />
                  </svg>
                  <sup className="footnote-mark" aria-hidden="true">
                    3
                  </sup>
                </button>
              </div>
              <div className="reel-actions">
                <button
                  type="button"
                  aria-label="Like"
                  aria-pressed={useful[i]}
                  onClick={() => setUseful((u) => u.map((v, j) => (j === i ? !v : v)))}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label={saved[i] ? 'Saved' : 'Save'}
                  aria-pressed={saved[i]}
                  onClick={() => setSaved((s) => s.map((v, j) => (j === i ? !v : v)))}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6.5 3.5h11v17l-5.5-4-5.5 4v-17Z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Transcript"
                  onClick={(e) => openSheet('transcript', e.currentTarget)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 5.5h3.5v3.5c0 1.6-.9 2.6-2.4 3M10.5 5.5H14M10.5 9H20M4 14h16M4 18.5h16" />
                  </svg>
                  <sup className="footnote-mark" aria-hidden="true">
                    1
                  </sup>
                </button>
                <a href="#practice" aria-label="Practise">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="8" width="14" height="11.5" rx="2" />
                    <path d="M7 4.5h11.5a2 2 0 0 1 2 2V16" />
                  </svg>
                </a>
                <button
                  type="button"
                  aria-label="More"
                  onClick={(e) => openSheet('report', e.currentTarget)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="reel-more">
                    <circle cx="5" cy="12" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="19" cy="12" r="1.6" />
                  </svg>
                  <sup className="footnote-mark" aria-hidden="true">
                    2
                  </sup>
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <div className="reel-progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="reel-tabs" aria-hidden="true">
        {tabs.map(([name, path], i) => (
          <span key={name} className={i === 0 ? 'is-on' : undefined}>
            <svg viewBox="0 0 24 24">
              <path d={path} />
            </svg>
            {name}
          </span>
        ))}
      </div>
      <div
        className="reel-sheet"
        ref={sheetRef}
        role="dialog"
        aria-modal="false"
        aria-label={sheet === 'sources' ? 'Sources' : sheet === 'transcript' ? 'Transcript' : 'Report a problem'}
        hidden={!sheet}
      >
        <span className="reel-sheet-grabber" aria-hidden="true" />
        {sheet === 'sources' && (
          <>
            <h3 tabIndex={-1}>Sources</h3>
            <p>
              This is an AI-generated study aid, not an authoritative statement of the law. Check the
              primary sources and your course materials.
            </p>
            <dl>
              <div>
                <dt>Jurisdiction</dt>
                <dd>{lesson.jurisdiction}</dd>
              </div>
              <div>
                <dt>Grounded in</dt>
                <dd>
                  {lesson.source.article}
                  <small>
                    {lesson.source.publisher} · {lesson.source.licence}
                  </small>
                </dd>
              </div>
              <div>
                <dt>Topic</dt>
                <dd>{lesson.topic}</dd>
              </div>
            </dl>
          </>
        )}
        {sheet === 'transcript' && (
          <>
            <h3 tabIndex={-1}>Transcript</h3>
            <p className="reel-sheet-transcript">{lesson.narration}</p>
            <p className="reel-sheet-note">The opening of a {lesson.length} lesson.</p>
          </>
        )}
        {sheet === 'report' && (
          <>
            <h3 tabIndex={-1}>Report a problem</h3>
            {reported ? (
              <p role="status">
                Thanks. In the app, “{reported}” goes to Wyllex’s review queue. This is a demo, so
                nothing was sent.
              </p>
            ) : (
              <>
                <div className="reel-sheet-options">
                  {reportReasons.map((reason) => (
                    <button key={reason} type="button" onClick={() => setReported(reason)}>
                      {reason}
                    </button>
                  ))}
                </div>
                <p className="reel-sheet-note">
                  Your report goes to Wyllex’s review queue, never to analytics. Items reported by
                  several students are withdrawn until reviewed.
                </p>
              </>
            )}
          </>
        )}
        <button type="button" className="reel-sheet-close" onClick={closeSheet}>
          Done
        </button>
      </div>
    </div>
  );
}

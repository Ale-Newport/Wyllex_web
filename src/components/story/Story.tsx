import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Phone } from '../phone/Phone';
import { ReelFeed } from './ReelFeed';
import { lessons } from '../../lib/lessons';
import { track } from '../../lib/analytics';

/** Same query as the pinned layout in global.css. */
export const PINNED_QUERY =
  '(min-width: 960px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)';

const chapters = [
  {
    title: 'One idea, about a minute.',
    body: 'Add your modules and Wyllex builds a feed of short, narrated lessons on their topics. Each one is animated and captioned, and made for the course you are actually taking. Swipe up for the next.',
  },
  {
    title: 'Every lesson shows its working.',
    body: 'Each lesson carries its jurisdiction, the sources it was grounded in with their licence, and an honest notice one tap away: AI-generated, not legal advice. Spot something wrong? Report it from the lesson and it goes to review.',
  },
  {
    title: 'Seven ways to explain a rule.',
    body: 'The explainer, animated and case stories, the whiteboard, compare, myth versus rule and Socratic questions. Pick the styles that suit you, or let your feed mix them.',
  },
];

/** Scroll progress at which each chapter and each lesson begins (pinned layout only). */
const chapterStarts = [0, 0.14, 0.38, 0.62];
const lessonStarts = [0, 0.7, 0.8, 0.9];
const stepFor = (starts: number[], p: number) =>
  starts.reduce((step, start, i) => (p >= start ? i : step), 0);

export default function Story({ children }: { children?: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const [chapter, setChapter] = useState(0);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const started = useRef(false);
  const completed = useRef(false);
  const lesson = lessons[index];

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pin = window.matchMedia(PINNED_QUERY);
    const sync = () => {
      setReducedMotion(reduce.matches);
      setPinned(pin.matches);
      // Reduced motion: nothing plays until the visitor presses play.
      if (reduce.matches) setPlaying(false);
    };
    sync();
    reduce.addEventListener('change', sync);
    pin.addEventListener('change', sync);
    return () => {
      reduce.removeEventListener('change', sync);
      pin.removeEventListener('change', sync);
    };
  }, []);

  const choose = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(lessons.length - 1, next)));
  }, []);

  useEffect(() => {
    if (chapter > 0 && !started.current) {
      started.current = true;
      track('scroll_demo_started');
    }
    if (index === lessons.length - 1 && !completed.current) {
      completed.current = true;
      track('scroll_demo_completed');
    }
  }, [chapter, index]);

  // Pinned desktop story: page scroll moves through the chapters and swipes the feed.
  useEffect(() => {
    if (!pinned || !section.current) return;
    let cleanup = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (cancelled || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const root = section.current;
      let lastChapter = -1;
      let lastLesson = -1;
      const ctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: root,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate(self) {
            const c = stepFor(chapterStarts, self.progress);
            const l = stepFor(lessonStarts, self.progress);
            if (c !== lastChapter) setChapter((lastChapter = c));
            if (l !== lastLesson) setIndex((lastLesson = l));
          },
        });
        // The rail fills as the story advances.
        gsap.fromTo(
          '.story-rail i',
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.4 },
          },
        );
      }, root);
      cleanup = () => ctx.revert();
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [pinned]);

  /** Move the page to a chapter, so the buttons and the scroll agree in the pinned story. */
  function go(next: number) {
    const clamped = Math.max(0, Math.min(lessons.length - 1, next));
    if (pinned && section.current) {
      const top = section.current.offsetTop;
      const distance = section.current.offsetHeight - window.innerHeight;
      const target = clamped === 0 ? chapterStarts[1] : lessonStarts[clamped];
      window.scrollTo({ top: top + distance * (target + 0.02), behavior: 'smooth' });
    }
    choose(clamped);
  }

  return (
    <section
      className="story"
      id="lessons"
      ref={section}
      data-chapter={pinned ? chapter : undefined}
      data-paused={playing ? undefined : ''}
      aria-labelledby="story-title"
    >
      <div className="story-stage">
        <div className="story-rail" aria-hidden="true">
          <i />
        </div>
        <div className="story-copy">
          <header className="story-hero story-step" data-step="0">
            <h1 id="story-title">Law worth scrolling.</h1>
            <p className="story-lede">
              Short, narrated lessons made from your own modules, and practice that proves you’ve got
              it. For law students, on iPhone and iPad.
            </p>
            <div className="story-cta">{children}</div>
          </header>
          {chapters.map((c, i) => (
            <div className="story-chapter story-step" data-step={i + 1} key={c.title}>
              <h2>{c.title}</h2>
              <p>{c.body}</p>
            </div>
          ))}
        </div>
        <figure className="story-device">
          <Phone className="story-phone" motion={{ pose: [-14, 5, -1.5], mode: 'story' }}>
            <ReelFeed
              index={index}
              onIndex={choose}
              playing={playing}
              onPlayingChange={setPlaying}
              scrollable={!pinned}
              reducedMotion={reducedMotion}
            />
          </Phone>
          <div className="feed-controls">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous lesson"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 15 6-6 6 6" />
              </svg>
            </button>
            <button
              type="button"
              className="feed-play"
              onClick={() => setPlaying(!playing)}
              aria-label={playing ? 'Pause lesson preview' : 'Play lesson preview'}
            >
              {playing ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 6v12M15 6v12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m9 6 9 6-9 6V6Z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === lessons.length - 1}
              aria-label="Next lesson"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <span className="feed-count" aria-live="polite">
              <span className="sr-only">Lesson </span>
              {index + 1}
              <span aria-hidden="true"> / </span>
              <span className="sr-only"> of </span>
              {lessons.length}
            </span>
          </div>
          <ol className="footnotes" aria-label="What the numbers on the lesson mean">
            <li>Captions are part of the picture. The full transcript is one tap away.</li>
            <li>
              More holds Report a problem: inaccurate, wrong jurisdiction, outdated or
              inappropriate.
            </li>
            <li>
              The ⓘ beside the module opens the notice and the sources: {lesson.jurisdiction}, grounded in “
              {lesson.source.article}”, {lesson.source.publisher}, {lesson.source.licence}.
            </li>
          </ol>
          <figcaption className="story-caption">
            Real Wyllex lessons, made in December 2026, shown as muted previews of their opening
            seconds.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

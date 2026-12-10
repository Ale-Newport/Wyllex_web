/**
 * Moves the phones on the page in 3D. Each `[data-phone-motion]` stage (see Phone.tsx) rests at its
 * pose; while it is on screen the script turns it with the scroll (it swings in from below and
 * settles at its pose near the middle of the viewport), with the pinned story's progress for the
 * story phone, and (all but the story phone, whose buttons must hold still) a little towards the
 * pointer on devices with a mouse. It writes four custom
 * properties per stage (--ry, --rx, --rz in degrees, --ty in px), eased every frame, and stops when
 * nothing moves. Under reduced motion it writes nothing, so each phone keeps its still resting pose.
 *
 * It also plays the app recordings (`video[data-in-view-play]`) only while they are on screen, and
 * wires each `[data-motion-toggle]` button to pause or play its section's recordings and floating.
 */

/** Same query as the pinned story layout (Story.tsx and global.css). */
const PINNED_QUERY =
  '(min-width: 960px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)';

/** The story phone's pose along the pinned story: [progress, turn, tip, lean]. */
const STORY_KEYS: [number, number, number, number][] = [
  [0, -16, 6, -2],
  [0.14, 12, 3, 1.5],
  [0.38, -10, 5, -1.2],
  [0.62, 14, 2, 2],
  [1, -8, 4, -1],
];

type Pose = { ry: number; rx: number; rz: number; ty: number };

interface Stage {
  el: HTMLElement;
  mode: 'scroll' | 'story';
  pose: [number, number, number];
  story: HTMLElement | null;
  cur: Pose | null;
  visible: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

function storyPose(p: number): [number, number, number] {
  for (let i = 1; i < STORY_KEYS.length; i++) {
    const [p1, ...b] = STORY_KEYS[i];
    const [p0, ...a] = STORY_KEYS[i - 1];
    if (p <= p1) {
      const t = smooth((p - p0) / (p1 - p0 || 1));
      return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as [number, number, number];
    }
  }
  const [, ...last] = STORY_KEYS[STORY_KEYS.length - 1];
  return last as [number, number, number];
}

export function initPhoneMotion() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const pinned = matchMedia(PINNED_QUERY);
  initRecordings(reduce);

  const stages: Stage[] = [...document.querySelectorAll<HTMLElement>('[data-phone-motion]')].map((el) => {
    const [ry = 0, rx = 0, rz = 0] = (el.dataset.pose ?? '').split(',').map(Number);
    return {
      el,
      mode: el.dataset.phoneMotion === 'story' ? 'story' : 'scroll',
      pose: [ry, rx, rz],
      story: el.closest<HTMLElement>('.story'),
      cur: null,
      visible: false,
    };
  });
  if (!stages.length) return;

  let pointer = { x: 0, y: 0 };
  let raf = 0;

  function target(s: Stage): Pose {
    const vh = window.innerHeight;
    let [ry, rx, rz] = s.pose;
    let ty = 0;
    if (s.mode === 'story' && s.story && pinned.matches) {
      const r = s.story.getBoundingClientRect();
      [ry, rx, rz] = storyPose(clamp(-r.top / Math.max(1, r.height - vh), 0, 1));
    } else {
      // c: where the stage's middle is, from -1 (a screen above centre) to 1 (a screen below).
      const r = s.el.getBoundingClientRect();
      const c = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);
      if (c > 0) {
        const e = smooth(c);
        ry = s.pose[0] * (1 + 1.4 * e);
        rx = s.pose[1] + 26 * e;
        rz = s.pose[2] * (1 + e);
        ty = 80 * e;
      } else {
        const e = smooth(-c);
        ry = s.pose[0] * (1 - 0.4 * e);
        rx = s.pose[1] - 10 * e;
        ty = -24 * e;
      }
    }
    // The story phone holds buttons: it never leans after the pointer that is aiming at one.
    if (fine.matches && s.mode !== 'story') {
      ry += pointer.x * 7;
      rx -= pointer.y * 5;
    }
    return { ry, rx, rz, ty };
  }

  function write(s: Stage) {
    const { ry, rx, rz, ty } = s.cur!;
    s.el.style.setProperty('--ry', ry.toFixed(2));
    s.el.style.setProperty('--rx', rx.toFixed(2));
    s.el.style.setProperty('--rz', rz.toFixed(2));
    s.el.style.setProperty('--ty', ty.toFixed(1));
  }

  function frame() {
    raf = 0;
    let moving = false;
    for (const s of stages) {
      if (!s.visible) continue;
      const t = target(s);
      if (!s.cur) {
        s.cur = t;
      } else {
        for (const k of ['ry', 'rx', 'rz', 'ty'] as const) {
          const d = t[k] - s.cur[k];
          s.cur[k] += d * 0.09;
          if (Math.abs(d) > 0.02) moving = true;
        }
      }
      write(s);
    }
    if (moving) raf = requestAnimationFrame(frame);
  }

  function wake() {
    if (!raf && !reduce.matches) raf = requestAnimationFrame(frame);
  }

  function clear() {
    cancelAnimationFrame(raf);
    raf = 0;
    for (const s of stages) {
      s.cur = null;
      for (const p of ['--ry', '--rx', '--rz', '--ty']) s.el.style.removeProperty(p);
    }
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const s = stages.find((x) => x.el === entry.target);
        if (s) s.visible = entry.isIntersecting;
      }
      wake();
    },
    { rootMargin: '20% 0px' },
  );
  stages.forEach((s) => io.observe(s.el));

  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake, { passive: true });
  addEventListener(
    'pointermove',
    (e) => {
      if (!fine.matches) return;
      pointer = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
      wake();
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    pointer = { x: 0, y: 0 };
    wake();
  });
  reduce.addEventListener('change', () => (reduce.matches ? clear() : wake()));
  pinned.addEventListener('change', wake);
  wake();
}

/** App recordings play only on screen, and only while their section isn't paused. */
function initRecordings(reduce: MediaQueryList) {
  const videos = [...document.querySelectorAll<HTMLVideoElement>('video[data-in-view-play]')];
  const visible = new Set<HTMLVideoElement>();
  const paused = (v: HTMLVideoElement) => v.closest('[data-paused]') !== null;

  const sync = (v: HTMLVideoElement) => {
    v.muted = true;
    if (visible.has(v) && !paused(v)) {
      if (v.preload === 'none') v.preload = 'auto';
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const v = entry.target as HTMLVideoElement;
        if (entry.isIntersecting) visible.add(v);
        else visible.delete(v);
        sync(v);
      }
    },
    { threshold: 0.35 },
  );
  videos.forEach((v) => io.observe(v));

  // Each toggle pauses or plays its section. Under reduced motion a section starts paused.
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-motion-toggle]')) {
    const section = button.closest<HTMLElement>('section');
    if (!section) continue;
    const render = () => {
      const isPaused = section.hasAttribute('data-paused');
      button.querySelector('[data-label]')!.textContent = isPaused ? 'Play previews' : 'Pause previews';
      button.dataset.state = isPaused ? 'paused' : 'playing';
    };
    if (reduce.matches) section.setAttribute('data-paused', '');
    button.hidden = false;
    button.addEventListener('click', () => {
      section.toggleAttribute('data-paused');
      render();
      videos.filter((v) => section.contains(v)).forEach(sync);
    });
    render();
  }
}

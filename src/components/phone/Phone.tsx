import type { CSSProperties, ReactNode } from 'react';

/** How a phone sits and moves: its resting angles, and what drives it (see src/lib/phoneMotion.ts). */
export interface PhoneMotion {
  /** Resting pose in degrees: turn (Y), tip (X) and lean (Z). */
  pose: [ry: number, rx: number, rz: number];
  /** `scroll`: turns into its pose as it crosses the viewport. `story`: follows the pinned story's progress. */
  mode?: 'scroll' | 'story';
  /**
   * Bob gently, this many seconds into the float cycle (so phones side by side don't bob in step).
   * Only in a section with a pause control (`[data-paused]`, WCAG 2.2.2); leave it out elsewhere.
   */
  float?: number;
}

/**
 * An iPhone outline drawn in CSS. The screen uses iOS points: `--pt` is one point at the rendered
 * size (the design grid is 402 × 874, iPhone 6.3"), so app UI inside keeps its real proportions.
 * With `motion`, the phone stands in 3D on a stage: angled at rest, and turned by scroll and pointer.
 */
export function Phone({
  children,
  className = '',
  label,
  motion,
  stageClassName = '',
}: {
  children: ReactNode;
  className?: string;
  label?: string;
  motion?: PhoneMotion;
  stageClassName?: string;
}) {
  const phone = (
    <div className={`phone ${className}`} role={label ? 'img' : undefined} aria-label={label}>
      <div className="phone-screen">{children}</div>
      <span className="phone-island" aria-hidden="true" />
      <span className="phone-glare" aria-hidden="true" />
    </div>
  );
  if (!motion) return phone;
  const [ry, rx, rz] = motion.pose;
  // The pose goes in --pose-*; the script writes --ry/--rx/--rz/--ty, so the two never fight over one property.
  const style = {
    '--pose-ry': ry,
    '--pose-rx': rx,
    '--pose-rz': rz,
    '--float-delay': `${-(motion.float ?? 0)}s`,
  } as CSSProperties;
  return (
    <div
      className={`phone-stage ${stageClassName}`}
      data-phone-motion={motion.mode ?? 'scroll'}
      data-pose={motion.pose.join(',')}
      data-float={motion.float === undefined ? undefined : ''}
      style={style}
    >
      {phone}
      <span className="phone-floor" aria-hidden="true" />
    </div>
  );
}

/** A real app screen image inside the phone (public/media/app/*.webp). */
export function PhoneScreenImage({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <img
      className="phone-image"
      src={src}
      alt={alt}
      width={603}
      height={1311}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

/**
 * A screen recording of the app inside the phone (public/media/app/*.mp4), muted and looping.
 * It loads and plays only while on screen, and never on its own under reduced motion: the poster
 * (a still of the same screen) stands in. src/lib/phoneMotion.ts does the playing.
 */
export function PhoneScreenVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  return (
    <video
      className="phone-image"
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      width={590}
      height={1282}
      aria-label={label}
      data-in-view-play=""
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}

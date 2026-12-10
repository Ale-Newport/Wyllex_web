import type { ReactNode } from 'react';

/**
 * An iPhone outline drawn in CSS. The screen uses iOS points: `--pt` is one point at the rendered
 * size (the design grid is 402 × 874, iPhone 6.3"), so app UI inside keeps its real proportions.
 */
export function Phone({
  children,
  className = '',
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div className={`phone ${className}`} role={label ? 'img' : undefined} aria-label={label}>
      <div className="phone-screen">{children}</div>
      <span className="phone-island" aria-hidden="true" />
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

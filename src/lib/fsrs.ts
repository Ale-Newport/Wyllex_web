/**
 * The first-review step of FSRS-5 with default parameters, ported from the Wyllex app
 * (ios/Wyllex/Core/Learning/FSRS.swift) so the website's flashcard shows the same intervals
 * the app's answer buttons show for a new card.
 */
export type Rating = 'again' | 'hard' | 'good' | 'easy';

export const ratings: Rating[] = ['again', 'hard', 'good', 'easy'];

const weights = [0.40255, 1.18385, 3.173, 15.69105];
const decay = -0.5;
const factor = 19 / 81;

/** Days until review for a stability, at the app's 0.9 retention target and 365-day cap. */
export function intervalDays(stability: number, desiredRetention = 0.9, maximum = 365): number {
  const raw = (stability / factor) * (Math.pow(desiredRetention, 1 / decay) - 1);
  return Math.min(Math.max(Math.round(raw), 1), maximum);
}

/** Minutes until a new card comes back after its first review. */
export function firstReviewMinutes(rating: Rating): number {
  if (rating === 'again') return 1;
  if (rating === 'hard') return 6;
  const stability = Math.max(weights[rating === 'good' ? 2 : 3], 0.1);
  return intervalDays(stability) * 24 * 60;
}

/** A short label such as "1 min", "6 min", "3 days" or "16 days". */
export function formatInterval(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const days = Math.round(minutes / (24 * 60));
  return days === 1 ? '1 day' : `${days} days`;
}

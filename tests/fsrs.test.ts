import { describe, expect, it } from 'vitest';
import { firstReviewMinutes, formatInterval, intervalDays, ratings } from '../src/lib/fsrs';

describe('flashcard intervals (FSRS-5, as in the app)', () => {
  it('gives a new card the app’s first-review intervals', () => {
    expect(ratings.map((r) => formatInterval(firstReviewMinutes(r)))).toEqual([
      '1 min',
      '6 min',
      '3 days',
      '16 days',
    ]);
  });
  it('keeps intervals between one day and a year', () => {
    expect(intervalDays(0.1)).toBe(1);
    expect(intervalDays(10_000)).toBe(365);
  });
  it('formats single days', () => {
    expect(formatInterval(24 * 60)).toBe('1 day');
  });
});

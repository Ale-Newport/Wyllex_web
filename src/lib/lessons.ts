/**
 * Real Wyllex lessons from the production library (made on 9–10 December 2026), trimmed to their
 * opening seconds for the website. Titles, modules, sources and narration are the lessons' own.
 */
export interface Lesson {
  slug: string;
  title: string;
  module: string;
  topic: string;
  jurisdiction: string;
  /** Length of the full lesson in the app. */
  length: string;
  source: { article: string; publisher: string; licence: string };
  /** What the clip on the website says (its captions). */
  narration: string;
}

export const lessons: Lesson[] = [
  {
    slug: 'royal-assent',
    title: 'Royal Assent in England and Wales',
    module: 'Public Law',
    topic: 'The Monarch and Royal Assent',
    jurisdiction: 'England and Wales',
    length: '1 min',
    source: { article: 'Royal assent', publisher: 'Wikipedia', licence: 'CC BY-SA 4.0' },
    narration:
      'In 1708, Queen Anne refused to approve a bill passed by Parliament. That formal approval is called royal assent, and the bill was the Scottish Militia Bill.',
  },
  {
    slug: 'why-enforce',
    title: 'Why Enforce a Contract?',
    module: 'Contract Law',
    topic: 'Theories of Contract',
    jurisdiction: 'England and Wales',
    length: '44 s',
    source: { article: 'English contract law', publisher: 'Wikipedia', licence: 'CC BY-SA 4.0' },
    narration:
      'Imagine Lee offers Mia twenty pounds to build a shelf, and Mia agrees in writing. Mia then spends five pounds on brackets for the job, but Lee backs out.',
  },
  {
    slug: 'equity',
    title: 'How Equity Broadened Contract Cancellation',
    module: 'Contract Law',
    topic: 'Historical Evolution of Cancellation',
    jurisdiction: 'England and Wales',
    length: '43 s',
    source: { article: 'English contract law', publisher: 'Wikipedia', licence: 'CC BY-SA 4.0' },
    narration:
      'Suppose you buy a ring after the seller wrongly tells you it’s gold. If the seller honestly believed that, could you still undo the deal?',
  },
  {
    slug: 'damages',
    title: 'Which Losses Does English Law Cover?',
    module: 'Contract Law',
    topic: 'Remedies for Breach',
    jurisdiction: 'England and Wales',
    length: '44 s',
    source: { article: 'English contract law', publisher: 'Wikipedia', licence: 'CC BY-SA 4.0' },
    narration:
      'Suppose a bakery breaks its promise to deliver your cake, so you buy another. An equivalent cake costs twenty pounds more, leaving you worse off by that amount.',
  },
];

export const lessonMedia = (slug: string) => ({
  video: `/media/lessons/lesson-${slug}.mp4`,
  poster: `/media/lessons/lesson-${slug}.webp`,
  captions: `/media/lessons/lesson-${slug}.vtt`,
});

/** Lesson styles the studio publishes (worker/wyllex_worker/capabilities.py). */
export const lessonStyles = [
  'The explainer',
  'Animated story',
  'Case story',
  'Whiteboard',
  'Compare',
  'Myth vs rule',
  'Socratic',
];

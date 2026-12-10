import { useRef, useState } from 'react';
import { firstReviewMinutes, formatInterval, ratings, type Rating } from '../../lib/fsrs';
import { track } from '../../lib/analytics';

/** Cards written from three real lessons, each quoting the lesson's source. */
const cards = [
  {
    front: 'Who last refused royal assent, and when?',
    back: 'Queen Anne, in 1708, to the Scottish Militia Bill.',
    source: 'Royal assent · Wikipedia · CC BY-SA 4.0',
  },
  {
    front: 'Mia spends £5 on brackets before Lee backs out. Which theory points to her loss?',
    back: 'Injurious reliance: Mia is worse off because she relied on Lee’s promise.',
    source: 'English contract law · Wikipedia · CC BY-SA 4.0',
  },
  {
    front: 'What do compensatory damages aim to do?',
    back: 'Put you where you would have been if the promise had been kept.',
    source: 'English contract law · Wikipedia · CC BY-SA 4.0',
  },
];

const labels: Record<Rating, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };

export default function Flashcards() {
  const [card, setCard] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const answerRef = useRef<HTMLParagraphElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const used = useRef(false);
  const current = cards[card];

  function reveal() {
    setRevealed(true);
    if (!used.current) {
      used.current = true;
      track('demo_used', { demo: 'flashcard' });
    }
    requestAnimationFrame(() => answerRef.current?.focus());
  }

  function rate(rating: Rating) {
    const when = formatInterval(firstReviewMinutes(rating));
    setResult(`${labels[rating]}: this card comes back in ${when}.`);
    setRevealed(false);
    setCard((c) => (c + 1) % cards.length);
    requestAnimationFrame(() => showRef.current?.focus());
  }

  return (
    <div className="cards">
      <p className="cards-count">
        Card {card + 1} of {cards.length}
      </p>
      <div className="card-flip" data-revealed={revealed || undefined}>
        <div className="card-face card-front" aria-hidden={revealed}>
          <p className="card-label">Question</p>
          <p className="card-text">{current.front}</p>
        </div>
        <div className="card-face card-back" aria-hidden={!revealed}>
          <p className="card-label">Answer</p>
          <p className="card-text" tabIndex={-1} ref={answerRef}>
            {current.back}
          </p>
          <p className="card-source">{current.source}</p>
        </div>
      </div>
      {revealed ? (
        <div className="card-ratings" role="group" aria-label="How well did you know it?">
          {ratings.map((r) => {
            const when = formatInterval(firstReviewMinutes(r));
            return (
              <button
                key={r}
                type="button"
                data-rating={r}
                onClick={() => rate(r)}
                aria-label={`${labels[r]}, next review in ${when}`}
              >
                <span>{labels[r]}</span>
                <small aria-hidden="true">{when}</small>
              </button>
            );
          })}
        </div>
      ) : (
        <button type="button" className="button button-ink card-show" onClick={reveal} ref={showRef}>
          Show answer
        </button>
      )}
      <p className="cards-result" role="status" aria-live="polite">
        {result ?? 'Rate how well you knew it. Each answer schedules the card’s next review.'}
      </p>
    </div>
  );
}

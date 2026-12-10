import { useRef, useState } from 'react';
import { track } from '../../lib/analytics';

const rungs = ['Not started', 'Introduced', 'Practising', 'Understood', 'Mastered'] as const;

/** Questions from the lesson “Royal Assent in England and Wales”. */
const questions = [
  {
    prompt: 'When did a monarch last refuse royal assent to a bill passed by Parliament?',
    options: ['1688', '1708', '1832'],
    answer: 1,
    why: 'Queen Anne refused the Scottish Militia Bill in 1708, the last refusal.',
  },
  {
    prompt: 'What is royal assent?',
    options: [
      'A vote in the House of Lords',
      'The monarch’s formal approval of a bill',
      'A ruling of the Supreme Court',
    ],
    answer: 1,
    why: 'Royal assent is the monarch’s formal approval, which turns a bill into an Act.',
  },
  {
    prompt: 'Which bill did Queen Anne refuse?',
    options: ['The Scottish Militia Bill', 'The Bill of Rights', 'The Act of Settlement'],
    answer: 0,
    why: 'It was the Scottish Militia Bill, in 1708.',
  },
];

/**
 * Watching moves a topic to Introduced; only graded practice moves it further.
 * In the app, progress is worked out from all graded practice over time; here each right answer
 * moves one rung so the rule is visible in a few clicks.
 */
export default function MasteryLadder() {
  const [level, setLevel] = useState(0);
  const [watched, setWatched] = useState(false);
  const [question, setQuestion] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const used = useRef(false);
  const q = questions[Math.min(question, questions.length - 1)];
  const done = level === rungs.length - 1;

  function note() {
    if (!used.current) {
      used.current = true;
      track('demo_used', { demo: 'mastery' });
    }
  }

  function watch() {
    note();
    setWatched(true);
    setLevel((l) => Math.max(l, 1));
    setFeedback({
      correct: false,
      text:
        level >= 1
          ? 'Watched again. Still Introduced: watching never counts as practice.'
          : 'Watched, not yet practised. Answer a question to move further.',
    });
  }

  function answer(choice: number) {
    note();
    if (choice === q.answer) {
      setLevel((l) => Math.min(rungs.length - 1, Math.max(l, 1) + 1));
      setQuestion((n) => n + 1);
      setFeedback({ correct: true, text: `Correct. ${q.why}` });
    } else {
      setFeedback({ correct: false, text: `Not quite. ${q.why} Your level stays where it is.` });
    }
  }

  function reset() {
    setLevel(0);
    setWatched(false);
    setQuestion(0);
    setFeedback(null);
  }

  return (
    <div className="ladder">
      <div className="ladder-topic">
        <p className="ladder-topic-name">The Monarch and Royal Assent</p>
        <p className="ladder-topic-module">Public Law · topic progress</p>
      </div>
      <ol className="ladder-rungs" aria-label="Topic progress">
        {rungs
          .map((name, i) => (
            <li
              key={name}
              data-state={i < level ? 'passed' : i === level ? 'current' : 'ahead'}
              aria-current={i === level ? 'step' : undefined}
            >
              <span className="ladder-dot" aria-hidden="true">
                {i < level ? (
                  <svg viewBox="0 0 24 24">
                    <path d="m6 12.5 4 4 8-9" />
                  </svg>
                ) : null}
              </span>
              {name}
              {i === level && <span className="sr-only"> (current level)</span>}
            </li>
          ))
          .reverse()}
      </ol>
      <div className="ladder-actions">
        {done ? (
          <p className="ladder-done" role="status">
            Mastered, on three right answers. In the app it takes graded practice spread over time.
          </p>
        ) : (
          <fieldset className="ladder-question">
            <legend>{q.prompt}</legend>
            <div className="ladder-options">
              {q.options.map((option, i) => (
                <button key={option} type="button" onClick={() => answer(i)}>
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <div className="ladder-buttons">
          <button type="button" className="button button-quiet" onClick={watch} disabled={done}>
            {watched ? 'Watch the lesson again' : 'Watch the lesson'}
          </button>
          {(level > 0 || watched) && (
            <button type="button" className="text-button" onClick={reset}>
              Start over
            </button>
          )}
        </div>
        <p
          className="ladder-feedback"
          data-correct={feedback ? feedback.correct : undefined}
          role="status"
          aria-live="polite"
        >
          {feedback?.text ?? 'Try watching first, then answer.'}
        </p>
      </div>
    </div>
  );
}

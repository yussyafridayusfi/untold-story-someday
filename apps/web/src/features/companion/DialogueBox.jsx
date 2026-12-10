import { useEffect, useRef, useState } from 'react';
import { spriteUrl } from '../island/sprites.js';

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Game-style dialogue: the companion's portrait and name, text that types itself out (a click or
 * Enter shows it all at once), then the choices. The text is in a live region for screen readers.
 *
 * When the node has `input`, the person answers in their own words instead: a writing box whose
 * submit button sends `{ ...input.submit, data: { note } }` through onChoose.
 */
export function DialogueBox({
  companion,
  chapterLabel,
  text,
  choices,
  input,
  mood,
  busy,
  onChoose,
  collapsed,
  onExpand,
}) {
  const [shown, setShown] = useState(0);
  const [words, setWords] = useState('');
  const firstChoice = useRef(null);
  const done = shown >= text.length;

  // A new line from the companion starts with an empty writing box.
  useEffect(() => setWords(''), [text]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(text.length);
      return undefined;
    }
    setShown(0);
    const timer = setInterval(() => {
      setShown((n) => {
        if (n >= text.length) {
          clearInterval(timer);
          return n;
        }
        return n + 2;
      });
    }, 28);
    return () => clearInterval(timer);
  }, [text]);

  useEffect(() => {
    if (done && !collapsed) firstChoice.current?.focus({ preventScroll: true });
  }, [done, collapsed, text]);

  const portrait = (
    <span className={`dialogue__portrait dialogue__portrait--${mood ?? 'idle'}`}>
      <img src={spriteUrl(companion.kind)} alt="" draggable={false} />
    </span>
  );

  if (collapsed) {
    return (
      <button type="button" className="dialogue-mini" onClick={onExpand}>
        {portrait}
        <span>Talk to {companion.name}</span>
      </button>
    );
  }

  return (
    <section className="dialogue" aria-label={`${companion.name} is talking`}>
      {portrait}
      <div
        className="dialogue__body"
        onClick={() => setShown(text.length)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !done) setShown(text.length);
        }}
      >
        <p className="dialogue__name">
          <span>{companion.name}</span>
          {chapterLabel ? <span className="dialogue__chapter">{chapterLabel}</span> : null}
        </p>
        <p className="dialogue__text" aria-live="polite">
          <span aria-hidden="true">{text.slice(0, shown)}</span>
          <span className="visually-hidden">{text}</span>
          {!done ? (
            <button type="button" className="dialogue__skip" onClick={() => setShown(text.length)}>
              <span className="visually-hidden">Show the whole line</span>▼
            </button>
          ) : null}
        </p>
      </div>
      <div
        className={
          input
            ? 'dialogue__choices dialogue__choices--wide dialogue__choices--input'
            : choices.length > 4
              ? 'dialogue__choices dialogue__choices--wide'
              : 'dialogue__choices'
        }
        role="group"
        aria-label="Your answer"
      >
        {done && input ? (
          <form
            className="dialogue__write"
            onSubmit={(e) => {
              e.preventDefault();
              const note = words.trim();
              if (note) onChoose({ ...input.submit, data: { note } });
            }}
          >
            <label className="visually-hidden" htmlFor="dialogue-words">
              {input.label}
            </label>
            <textarea
              id="dialogue-words"
              ref={firstChoice}
              className="dialogue__textarea"
              value={words}
              maxLength={input.maxLength}
              placeholder={input.placeholder}
              onChange={(e) => setWords(e.target.value)}
              onKeyDown={(e) => {
                // Ctrl/Cmd+Enter sends; plain Enter is a new line.
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form.requestSubmit();
              }}
            />
            <div className="dialogue__write-row">
              <button type="submit" className="dialogue__choice" disabled={busy || !words.trim()}>
                <span className="dialogue__arrow" aria-hidden="true">▶</span>
                {input.submit.label}
              </button>
              {choices.map((choice) => (
                <button
                  key={choice.label}
                  type="button"
                  className="dialogue__choice"
                  disabled={busy}
                  onClick={() => onChoose(choice)}
                >
                  {choice.label}
                </button>
              ))}
              <span className="dialogue__count">
                {words.length}/{input.maxLength}
              </span>
            </div>
          </form>
        ) : null}
        {done && !input
          ? choices.map((choice, i) => (
              <button
                key={choice.label}
                ref={i === 0 ? firstChoice : undefined}
                type="button"
                className="dialogue__choice"
                disabled={busy}
                onClick={() => onChoose(choice)}
              >
                <span className="dialogue__arrow" aria-hidden="true">▶</span>
                {choice.label}
              </button>
            ))
          : null}
      </div>
    </section>
  );
}

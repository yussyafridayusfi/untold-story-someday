import { pickPrompt, promptByKey } from './prompts.js';

/**
 * A gentle question to write from. Optional: "Write freely" drops it, and with no prompt there's just
 * a small offer of one. The chosen prompt's key is saved on the entry (it completes the "reflect" quest).
 */
export function PromptCard({ promptKey, onChange }) {
  const prompt = promptByKey(promptKey);

  if (!prompt) {
    return (
      <div className="prompt-offer">
        <button type="button" className="link-button" onClick={() => onChange(pickPrompt().key)}>
          Need a nudge? Show me a question
        </button>
      </div>
    );
  }

  return (
    <figure className="prompt-card">
      <span className="prompt-card__pin" aria-hidden="true" />
      <figcaption className="prompt-card__label">A question for today</figcaption>
      <blockquote className="prompt-card__text">{prompt.text}</blockquote>
      <div className="prompt-card__actions">
        <button type="button" className="btn btn--ghost btn--small" onClick={() => onChange(pickPrompt(undefined, prompt.key).key)}>
          Show another
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => onChange(null)}>
          Write freely
        </button>
      </div>
    </figure>
  );
}

import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

/**
 * Shown whenever someone picks "Find support". Plain, calm, and never in the way:
 * the app is a journal, not a crisis service, and says so.
 */
export function SupportSheet({ open, onClose, supportContact }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="support-sheet" onClose={onClose} aria-labelledby="support-title">
      <h2 id="support-title" className="support-sheet__title">You don't have to go through this alone</h2>
      <p>
        This island is a quiet place to write, but it can't be there for you the way a person can. If things feel
        too heavy, please reach out to someone.
      </p>
      {supportContact ? (
        <div className="support-sheet__contact">
          <p className="support-sheet__label">Your person</p>
          <p className="support-sheet__value">{supportContact}</p>
        </div>
      ) : (
        <p className="support-sheet__hint">
          You can save someone you trust here in <Link to="/settings#support" onClick={onClose}>Settings</Link>.
        </p>
      )}
      <ul className="support-sheet__list">
        <li>
          <strong>If you might be in danger or thinking about ending your life,</strong> call your local emergency
          number now, or go to the nearest emergency department.
        </li>
        <li>
          Talk to a crisis line in your country. You can find one at{' '}
          <a href="https://findahelpline.com" target="_blank" rel="noreferrer">
            findahelpline.com
          </a>
          .
        </li>
        <li>Message or call a friend, family member, or someone you trust, even just to say "today is hard".</li>
      </ul>
      <form method="dialog">
        <button type="submit" className="btn btn--primary">
          Back to the island
        </button>
      </form>
    </dialog>
  );
}

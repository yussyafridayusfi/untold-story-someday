import { useEffect, useRef } from 'react';

/**
 * A form in a pop-up: a modal dialog in the middle of the screen, a bottom sheet on phones.
 * Escape or the form's Cancel closes it (`onClose`), and the browser puts focus back on the button
 * that opened it. The children are only mounted while it's open, so the form starts fresh each time.
 * Inside, use `.form-sheet__form` with a `.form-sheet__body` and a `.form-sheet__footer`.
 */
export function FormSheet({ open, onClose, eyebrow, title, intro, children }) {
  const dialogRef = useRef(null);
  const titleId = `form-sheet-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="form-sheet" aria-labelledby={titleId} onClose={onClose}>
      <header className="form-sheet__header">
        {eyebrow ? <p className="page__eyebrow">{eyebrow}</p> : null}
        <h2 id={titleId} className="form-sheet__title">
          {title}
        </h2>
        {intro ? <p className="form-sheet__intro">{intro}</p> : null}
      </header>
      {open ? children : null}
    </dialog>
  );
}

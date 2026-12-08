/** Inline loading and error states for a section of a page (the full-page versions are in FullPageStatus). */
export function SectionLoading({ label = 'Loading' }) {
  return (
    <div className="section-status" role="status">
      <span className="spinner spinner--small" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

export function SectionError({ error, onRetry, what = 'this' }) {
  return (
    <div className="section-status section-status--error" role="alert">
      <p>
        Couldn't load {what}. {error?.message}
      </p>
      {onRetry ? (
        <button type="button" className="btn btn--secondary btn--small" onClick={() => onRetry()}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

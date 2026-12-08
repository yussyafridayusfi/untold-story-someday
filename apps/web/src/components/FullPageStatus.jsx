export function FullPageStatus({ kind, message, onRetry }) {
  return (
    <main className="full-page-status" aria-live="polite" aria-busy={kind === 'loading'}>
      {kind === 'loading' ? <span className="spinner" aria-hidden="true" /> : null}
      <p className={kind === 'error' ? 'full-page-status__error' : undefined}>{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn--secondary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </main>
  );
}

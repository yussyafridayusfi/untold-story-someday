import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="full-page-status">
      <h1 className="page__title">This page doesn't exist</h1>
      <p>The link may be old, or the address has a typo.</p>
      <Link className="btn btn--secondary" to="/">
        Back to the dashboard
      </Link>
    </main>
  );
}

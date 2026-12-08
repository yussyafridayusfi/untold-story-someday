import { useOutletContext } from 'react-router';

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user, settings } = useOutletContext();
  const today = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: settings?.timezone,
  }).format(new Date());

  return (
    <section className="page">
      <header className="page__header">
        <p className="page__eyebrow">{today}</p>
        <h1 className="page__title">
          {greeting()}, {user.displayName}
        </h1>
      </header>
      {/* TODO(phase 3): month calendar with mood tints, entry counts and scheduled-letter markers. */}
      <div className="empty">
        <p className="empty__label">Coming soon (build phase 3)</p>
        <p className="empty__text">
          Your month calendar will live here, with each day tinted by its mood and marked when a letter is due.
        </p>
      </div>
    </section>
  );
}

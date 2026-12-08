// TODO(phase 2-5): each of these routes is replaced by its real page in a later build phase.
export function ComingSoonPage({ title, phase, description }) {
  return (
    <section className="page">
      <header className="page__header">
        <h1 className="page__title">{title}</h1>
      </header>
      <div className="empty">
        <p className="empty__label">Coming soon (build phase {phase})</p>
        <p className="empty__text">{description}</p>
      </div>
    </section>
  );
}

export function AuthCard({ title, intro, children, footer }) {
  return (
    <main className="auth">
      <div className="auth__panel">
        <p className="wordmark auth__wordmark">untold story, someday</p>
        <h1 className="auth__title">{title}</h1>
        {intro ? <p className="auth__intro">{intro}</p> : null}
        {children}
        {footer ? <p className="auth__footer">{footer}</p> : null}
      </div>
    </main>
  );
}

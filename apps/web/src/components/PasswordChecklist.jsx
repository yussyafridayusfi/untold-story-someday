import { PASSWORD_RULES } from '../features/auth/passwordRules.js';

/** Live checklist under a new-password field (sign-up and Settings). */
export function PasswordChecklist({ password }) {
  return (
    <ul className="checklist" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.id} className={met ? 'checklist__item checklist__item--met' : 'checklist__item'}>
            <span className="checklist__mark" aria-hidden="true">
              {met ? '✓' : '·'}
            </span>
            {rule.label}
            <span className="visually-hidden">{met ? ' (done)' : ' (not yet)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

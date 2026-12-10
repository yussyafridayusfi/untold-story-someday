import { useId } from 'react';

const WORDS = { 1: 'Running on empty', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Fully charged' };

/** Energy as a little battery: five radio cells that fill up to the chosen level, plus "Not set". */
export function EnergyBattery({ value, onChange }) {
  const name = useId();
  return (
    <fieldset className="picker">
      <legend className="field__label">Energy</legend>
      <div className="battery-row">
        <div className="battery" data-level={value ?? 0}>
          {[1, 2, 3, 4, 5].map((level) => (
            <label key={level} className={`battery__cell${value !== null && level <= value ? ' battery__cell--on' : ''}`}>
              <input
                type="radio"
                name={name}
                checked={value === level}
                onChange={() => onChange(level)}
                aria-label={`${level} of 5, ${WORDS[level].toLowerCase()}`}
              />
            </label>
          ))}
          <span className="battery__tip" aria-hidden="true" />
        </div>
        <label className={`level-option level-option--wide${value === null ? ' level-option--selected' : ''}`}>
          <input type="radio" name={name} checked={value === null} onChange={() => onChange(null)} />
          Not set
        </label>
      </div>
      <p className="field__hint" aria-live="polite">
        {value ? WORDS[value] : 'How much energy did you have?'}
      </p>
    </fieldset>
  );
}

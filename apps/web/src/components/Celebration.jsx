import { useEffect, useMemo } from 'react';

const COLOURS = ['#f2a55a', '#7cc46a', '#f29ab8', '#8cc8ec', '#b9a6ec', '#ffd36b'];

/**
 * A short burst of pixel confetti with a toast. Purely decorative: the words are also said by the
 * companion. Nothing moves when reduced motion is on; the toast still shows.
 */
export function Celebration({ message, onDone, duration = 3200 }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        drift: (Math.random() - 0.5) * 120,
        colour: COLOURS[i % COLOURS.length],
        size: 6 + Math.round(Math.random() * 4),
      })),
    [],
  );

  useEffect(() => {
    const timer = setTimeout(() => onDone?.(), duration);
    return () => clearTimeout(timer);
  }, [onDone, duration]);

  return (
    <div className="celebration" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="celebration__piece"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            background: p.colour,
            animationDelay: `${p.delay}s`,
            '--drift': `${p.drift}px`,
          }}
        />
      ))}
      {message ? <p className="celebration__toast">{message}</p> : null}
    </div>
  );
}

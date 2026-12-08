/** A mood as a small colored chip. The mood's own color tints it; the text stays in the body color. */
export function MoodChip({ mood, size = 'md' }) {
  if (!mood) return null;
  return (
    <span className={`mood-chip mood-chip--${size}`} style={{ '--mood': mood.color }}>
      <span className="mood-chip__emoji" aria-hidden="true">
        {mood.emoji}
      </span>
      <span className="mood-chip__name">{mood.name}</span>
    </span>
  );
}

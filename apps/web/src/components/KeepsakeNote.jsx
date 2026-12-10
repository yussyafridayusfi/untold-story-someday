import { useEffect } from 'react';
import { spriteUrl } from '../features/island/sprites.js';

/**
 * The companion's note when a new memory is first saved: "I'll keep this safe." It closes on its own
 * after a while, or with the button. With companion chatter off, it's just the collection count.
 */
export function KeepsakeNote({ companion, chatter, count, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 9000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="keepsake" role="status">
      {chatter ? (
        <span className="keepsake__portrait" aria-hidden="true">
          <img src={spriteUrl(companion.kind)} alt="" draggable={false} />
        </span>
      ) : (
        <span className="keepsake__star" aria-hidden="true">
          ✦
        </span>
      )}
      <div className="keepsake__text">
        {chatter ? (
          <p className="keepsake__line">
            <strong>{companion.name}:</strong> I'll keep this safe.
          </p>
        ) : null}
        <p className="keepsake__count">
          Memory collected{count ? ` · ${count} in your collection` : ''}
        </p>
      </div>
      <button type="button" className="keepsake__close" onClick={onClose} aria-label="Close">
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

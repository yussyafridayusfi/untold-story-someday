import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { MoodSheet } from '../features/moods/MoodSheet.jsx';
import { feltLine, lastFeltLine, moveId, usageShare } from '../features/moods/palette.js';
import { useMoods, useReorderMoods, useUpdateMood } from '../features/moods/useMoods.js';
import { todayIn } from '../lib/dates.js';
import { RoomHeader } from '../components/RoomHeader.jsx';

function MoodCard({ mood, index, count, maxUse, today, onMove, onEdit, drag }) {
  const updateMood = useUpdateMood();
  const toggleArchived = () => updateMood.mutate({ id: mood.id, isArchived: !mood.isArchived });
  const archiveError = updateMood.error?.message;
  const active = !mood.isArchived;
  const isDropTarget = drag.overIndex === index && drag.draggingId && drag.draggingId !== mood.id;

  return (
    <li
      className={[
        'mood-card',
        drag.draggingId === mood.id && 'mood-card--dragging',
        isDropTarget && (drag.fromIndex < index ? 'mood-card--drop-after' : 'mood-card--drop-before'),
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ '--mood': mood.color, '--share': usageShare(mood.last30Count, maxUse) }}
      draggable={active}
      onDragStart={active ? (event) => drag.start(event, mood.id, index) : undefined}
      onDragOver={active ? (event) => drag.over(event, index) : undefined}
      onDrop={active ? (event) => drag.drop(event, index) : undefined}
      onDragEnd={active ? drag.end : undefined}
    >
      {active ? (
        <span className="mood-card__handle" aria-hidden="true" title="Drag to reorder">
          ⠿
        </span>
      ) : null}
      <span className="mood-card__badge" aria-hidden="true">
        {mood.emoji}
      </span>
      <div className="mood-card__text">
        <span className="mood-card__name">
          {mood.name}
          {mood.isDefault ? <span className="mood-card__tag">starter</span> : null}
        </span>
        {/* A mood never felt says so once; otherwise how often lately, then when. */}
        <span className="mood-card__felt">{mood.lastUsedAt ? feltLine(mood.last30Count) : lastFeltLine(null, today)}</span>
        <span className="usage-bar" aria-hidden="true">
          <span className="usage-bar__fill" />
        </span>
        {mood.lastUsedAt ? <span className="mood-card__last">{lastFeltLine(mood.lastUsedAt, today)}</span> : null}
      </div>
      {archiveError ? (
        <p className="field__error mood-card__error" role="alert">
          {archiveError}
        </p>
      ) : null}
      <div className="mood-card__actions">
        {active ? (
          <>
            <button
              type="button"
              className="icon-btn icon-btn--small"
              onClick={() => onMove(index, -1)}
              disabled={index === 0}
              aria-label={`Move ${mood.name} up`}
              title="Move up"
            >
              <span aria-hidden="true">↑</span>
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--small"
              onClick={() => onMove(index, 1)}
              disabled={index === count - 1}
              aria-label={`Move ${mood.name} down`}
              title="Move down"
            >
              <span aria-hidden="true">↓</span>
            </button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onEdit(mood)} aria-label={`Edit ${mood.name}`}>
              Edit
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={toggleArchived}
          disabled={updateMood.isPending}
          aria-label={`${active ? 'Archive' : 'Restore'} ${mood.name}`}
        >
          {active ? 'Archive' : 'Restore'}
        </button>
      </div>
    </li>
  );
}

export function MoodsPage() {
  const { settings } = useOutletContext();
  const today = todayIn(settings?.timezone);
  const moods = useMoods();
  const reorder = useReorderMoods();
  const [sheet, setSheet] = useState({ open: false, mood: null });
  const [announcement, setAnnouncement] = useState('');
  const [dragState, setDragState] = useState({ draggingId: null, fromIndex: -1, overIndex: -1 });

  const active = moods.data?.filter((m) => !m.isArchived) ?? [];
  const archived = moods.data?.filter((m) => m.isArchived) ?? [];
  const maxUse = Math.max(0, ...active.map((m) => m.last30Count ?? 0));

  // Archived moods keep their place at the end; only active ones are reordered.
  const saveOrder = (ids, movedId) => {
    reorder.mutate([...ids, ...archived.map((m) => m.id)]);
    const mood = active.find((m) => m.id === movedId);
    setAnnouncement(`${mood.name} moved to position ${ids.indexOf(movedId) + 1} of ${ids.length}.`);
  };

  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= active.length) return;
    const id = active[index].id;
    saveOrder(moveId(active.map((m) => m.id), id, target), id);
  };

  // Native drag and drop. The ↑/↓ buttons are the keyboard and touch path.
  const drag = {
    ...dragState,
    start: (event, id, index) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
      setDragState({ draggingId: id, fromIndex: index, overIndex: index });
    },
    over: (event, index) => {
      if (!dragState.draggingId) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (dragState.overIndex !== index) setDragState((s) => ({ ...s, overIndex: index }));
    },
    drop: (event, index) => {
      event.preventDefault();
      const id = dragState.draggingId;
      setDragState({ draggingId: null, fromIndex: -1, overIndex: -1 });
      if (!id || dragState.fromIndex === index) return;
      saveOrder(moveId(active.map((m) => m.id), id, index), id);
    },
    end: () => setDragState({ draggingId: null, fromIndex: -1, overIndex: -1 }),
  };
  const noDrag = { draggingId: null, fromIndex: -1, overIndex: -1, start() {}, over() {}, drop() {}, end() {} };

  const openSheet = (mood = null) => setSheet({ open: true, mood });

  return (
    <section className="page page--moods">
      <RoomHeader place="paint" />
      <header className="page__header moods-header">
        <div>
          <p className="page__eyebrow">The paint shed</p>
          <h1 className="page__title">My emotions</h1>
          <p className="page__intro">
            The feelings you pick from when you write or check in. Archiving one hides it from the picker but keeps it
            on past memories.
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => openSheet()}>
          Mix a new mood
        </button>
      </header>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      {reorder.isError ? <FormAlert>Couldn't save the new order. {reorder.error.message}</FormAlert> : null}

      {moods.isPending ? (
        <SectionLoading label="Loading moods" />
      ) : moods.isError ? (
        <SectionError error={moods.error} onRetry={moods.refetch} what="your moods" />
      ) : active.length === 0 ? (
        <div className="empty">
          <p className="empty__label">The shelves are empty</p>
          <p className="empty__text">Restore an archived mood below, or mix a new one.</p>
        </div>
      ) : (
        <ol className="mood-cards" aria-label="Your moods, in the order the picker shows them">
          {active.map((mood, index) => (
            <MoodCard
              key={mood.id}
              mood={mood}
              index={index}
              count={active.length}
              maxUse={maxUse}
              today={today}
              onMove={move}
              onEdit={openSheet}
              drag={drag}
            />
          ))}
        </ol>
      )}

      {archived.length > 0 ? (
        <details className="archived">
          <summary className="archived__summary">Archived ({archived.length})</summary>
          <ul className="mood-cards">
            {archived.map((mood, index) => (
              <MoodCard
                key={mood.id}
                mood={mood}
                index={index}
                count={archived.length}
                maxUse={maxUse}
                today={today}
                onMove={() => {}}
                onEdit={openSheet}
                drag={noDrag}
              />
            ))}
          </ul>
        </details>
      ) : null}

      <MoodSheet open={sheet.open} mood={sheet.mood} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </section>
  );
}

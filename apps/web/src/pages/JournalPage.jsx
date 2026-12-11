import { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MoodChip } from '../components/MoodChip.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { useEntryList, useTags } from '../features/entries/useEntries.js';
import { useMoods } from '../features/moods/useMoods.js';
import { formatEntryDate } from '../lib/dates.js';
import { RoomHeader } from '../components/RoomHeader.jsx';

const FILTER_KEYS = ['q', 'moodId', 'tag', 'from', 'to'];
const PAGE_SIZE = 20;

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function Filters({ params, setParam, clear, hasFilters }) {
  const moods = useMoods();
  const tags = useTags();
  const id = useId();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debouncedSearch = useDebounced(search, 300);

  useEffect(() => {
    if ((params.get('q') ?? '') !== debouncedSearch) setParam('q', debouncedSearch);
    // Only the debounced text should push to the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // "Clear filters" empties the URL; mirror that into the search box.
  useEffect(() => {
    if (!params.get('q')) setSearch('');
  }, [params]);

  return (
    <form className="filters" role="search" onSubmit={(event) => event.preventDefault()}>
      <MoodChips moods={moods.data} selected={params.get('moodId')} onSelect={(moodId) => setParam('moodId', moodId)} />
      <div className="filters__field filters__field--search">
        <label htmlFor={`${id}-q`} className="filters__label">
          Search
        </label>
        <input
          id={`${id}-q`}
          type="search"
          className="input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="A word you remember writing"
          maxLength={200}
        />
      </div>

      <div className="filters__field filters__field--tag">
        <label htmlFor={`${id}-tag`} className="filters__label">
          Tag
        </label>
        <select
          id={`${id}-tag`}
          className="input"
          value={params.get('tag') ?? ''}
          onChange={(event) => setParam('tag', event.target.value)}
        >
          <option value="">Any tag</option>
          {tags.data?.map((tag) => (
            <option key={tag.name} value={tag.name}>
              #{tag.name} ({tag.entryCount})
            </option>
          ))}
        </select>
      </div>
      <div className="filters__field">
        <label htmlFor={`${id}-from`} className="filters__label">
          From
        </label>
        <input
          id={`${id}-from`}
          type="date"
          className="input"
          value={params.get('from') ?? ''}
          max={params.get('to') || undefined}
          onChange={(event) => setParam('from', event.target.value)}
        />
      </div>
      <div className="filters__field">
        <label htmlFor={`${id}-to`} className="filters__label">
          To
        </label>
        <input
          id={`${id}-to`}
          type="date"
          className="input"
          value={params.get('to') ?? ''}
          min={params.get('from') || undefined}
          onChange={(event) => setParam('to', event.target.value)}
        />
      </div>
      {hasFilters ? (
        <button type="button" className="btn btn--ghost filters__clear" onClick={clear}>
          Clear filters
        </button>
      ) : null}
    </form>
  );
}

/** Moods as emoji chips: tap one to see only those memories, tap it again (or "All") to see every one. */
function MoodChips({ moods, selected, onSelect }) {
  if (!moods?.length) return null;
  // Archived moods only show up when one is already the filter.
  const shown = moods.filter((m) => !m.isArchived || m.id === selected);
  return (
    <div className="mood-chips" role="group" aria-label="Filter by mood">
      <button type="button" className="mood-chips__chip" aria-pressed={!selected} onClick={() => onSelect('')}>
        All
      </button>
      {shown.map((mood) => (
        <button
          key={mood.id}
          type="button"
          className="mood-chips__chip"
          style={{ '--mood': mood.color }}
          aria-pressed={selected === mood.id}
          onClick={() => onSelect(selected === mood.id ? '' : mood.id)}
        >
          <span aria-hidden="true">{mood.emoji}</span> {mood.name}
        </button>
      ))}
    </div>
  );
}

function EntryCard({ entry }) {
  return (
    <li className="entry-list__item">
      <Link to={`/journal/${entry.id}`} className="entry-card" style={entry.mood ? { '--mood': entry.mood.color } : undefined}>
        <span className="entry-card__tape" aria-hidden="true" />
        <div className="entry-card__top">
          <time className="entry-card__date" dateTime={entry.entryDate}>
            {formatEntryDate(entry.entryDate)}
          </time>
          <MoodChip mood={entry.mood} size="sm" />
        </div>
        <h3 className="entry-card__title">{entry.title || 'Untitled memory'}</h3>
        {entry.excerpt ? (
          <p className="entry-card__excerpt">
            {entry.excerpt}
            {entry.hasMore ? '…' : ''}
          </p>
        ) : (
          <p className="entry-card__excerpt entry-card__excerpt--empty">Just a feeling, no words</p>
        )}
        {entry.tags.length ? (
          <ul className="tag-list tag-list--stickers" aria-label="Tags">
            {entry.tags.map((tag) => (
              <li key={tag} className="tag">
                #{tag}
              </li>
            ))}
          </ul>
        ) : null}
      </Link>
    </li>
  );
}

export function JournalPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);

  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || undefined]));
  const hasFilters = FILTER_KEYS.some((key) => params.get(key));
  const list = useEntryList({ ...filters, page, pageSize: PAGE_SIZE });

  // Any filter change goes back to page 1.
  const setParam = (key, value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: key === 'q' },
    );
  const clear = () => setParams({});
  const goToPage = (n) => {
    setParam('page', n > 1 ? String(n) : '');
    window.scrollTo({ top: 0 });
  };

  const data = list.data;

  return (
    <section className="page">
      <RoomHeader place="study" />
      <header className="page__header page__header--row">
        <div>
          <h1 className="page__title">Memory collection</h1>
          {data ? (
            <p className="page__intro">
              {hasFilters
                ? `${data.total === 1 ? '1 memory' : `${data.total} memories`} found`
                : data.total === 0
                  ? 'Every memory you write is kept here.'
                  : `${data.total === 1 ? '1 memory' : `${data.total} memories`} kept safe`}
            </p>
          ) : null}
        </div>
        <Link to="/journal/new" className="btn btn--primary">
          Write a memory
        </Link>
      </header>

      <Filters params={params} setParam={setParam} clear={clear} hasFilters={hasFilters} />

      {list.isPending ? (
        <SectionLoading label="Opening your collection" />
      ) : list.isError ? (
        <SectionError error={list.error} onRetry={list.refetch} what="your memories" />
      ) : data.items.length === 0 ? (
        hasFilters ? (
          <div className="empty">
            <p className="empty__label">No memories match these filters</p>
            <p className="empty__text">Try another word, mood or date range.</p>
            <button type="button" className="btn btn--secondary btn--small empty__action" onClick={clear}>
              Clear filters
            </button>
          </div>
        ) : page > 1 ? (
          <div className="empty">
            <p className="empty__label">This page is empty</p>
            <button type="button" className="btn btn--secondary btn--small empty__action" onClick={() => goToPage(1)}>
              Back to the newest memories
            </button>
          </div>
        ) : (
          <div className="empty">
            <p className="empty__label">Your collection is waiting for its first memory</p>
            <p className="empty__text">It can be one line. It saves on its own while you write.</p>
            <Link to="/journal/new" className="btn btn--primary btn--small empty__action">
              Write a memory
            </Link>
          </div>
        )
      ) : (
        <>
          <ol className={`entry-list entry-list--scrapbook${list.isPlaceholderData ? ' entry-list--stale' : ''}`} aria-busy={list.isFetching}>
            {data.items.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </ol>
          {data.totalPages > 1 ? (
            <nav className="pager" aria-label="Pages">
              <button
                type="button"
                className="btn btn--secondary btn--small"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
              >
                Newer
              </button>
              <span className="pager__status">
                Page {page} of {data.totalPages}
              </span>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                disabled={page >= data.totalPages}
                onClick={() => goToPage(page + 1)}
              >
                Older
              </button>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}

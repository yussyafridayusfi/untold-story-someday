import { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MoodChip } from '../components/MoodChip.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { useEntryList, useTags } from '../features/entries/useEntries.js';
import { useMoods } from '../features/moods/useMoods.js';
import { formatEntryDate } from '../lib/dates.js';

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
          placeholder="Words in a title or entry"
          maxLength={200}
        />
      </div>
      <div className="filters__field">
        <label htmlFor={`${id}-mood`} className="filters__label">
          Mood
        </label>
        <select
          id={`${id}-mood`}
          className="input"
          value={params.get('moodId') ?? ''}
          onChange={(event) => setParam('moodId', event.target.value)}
        >
          <option value="">Any mood</option>
          {moods.data?.map((mood) => (
            <option key={mood.id} value={mood.id}>
              {mood.emoji} {mood.name}
              {mood.isArchived ? ' (archived)' : ''}
            </option>
          ))}
        </select>
      </div>
      <div className="filters__field">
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

function EntryCard({ entry }) {
  return (
    <li>
      <Link to={`/journal/${entry.id}`} className="entry-card" style={entry.mood ? { '--mood': entry.mood.color } : undefined}>
        <div className="entry-card__top">
          <time className="entry-card__date" dateTime={entry.entryDate}>
            {formatEntryDate(entry.entryDate)}
          </time>
          <MoodChip mood={entry.mood} size="sm" />
        </div>
        <h3 className="entry-card__title">{entry.title || 'Untitled'}</h3>
        {entry.excerpt ? (
          <p className="entry-card__excerpt">
            {entry.excerpt}
            {entry.hasMore ? '…' : ''}
          </p>
        ) : (
          <p className="entry-card__excerpt entry-card__excerpt--empty">Nothing written yet</p>
        )}
        {entry.tags.length ? (
          <ul className="tag-list" aria-label="Tags">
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
      <header className="page__header page__header--row">
        <div>
          <h1 className="page__title">My Daily Journal</h1>
          {data ? (
            <p className="page__intro">
              {data.total === 1 ? '1 entry' : `${data.total} entries`}
              {hasFilters ? ' match these filters' : ''}
            </p>
          ) : null}
        </div>
        <Link to="/journal/new" className="btn btn--primary">
          Write today's entry
        </Link>
      </header>

      <Filters params={params} setParam={setParam} clear={clear} hasFilters={hasFilters} />

      {list.isPending ? (
        <SectionLoading label="Loading entries" />
      ) : list.isError ? (
        <SectionError error={list.error} onRetry={list.refetch} what="your entries" />
      ) : data.items.length === 0 ? (
        hasFilters ? (
          <div className="empty">
            <p className="empty__label">No entries match these filters</p>
            <p className="empty__text">Try a different word or date range.</p>
            <button type="button" className="btn btn--secondary btn--small empty__action" onClick={clear}>
              Clear filters
            </button>
          </div>
        ) : page > 1 ? (
          <div className="empty">
            <p className="empty__label">This page is empty</p>
            <button type="button" className="btn btn--secondary btn--small empty__action" onClick={() => goToPage(1)}>
              Back to the newest entries
            </button>
          </div>
        ) : (
          <div className="empty">
            <p className="empty__label">Nothing written yet</p>
            <p className="empty__text">Your first entry can be one line. It saves on its own while you type.</p>
            <Link to="/journal/new" className="btn btn--primary btn--small empty__action">
              Write today's entry
            </Link>
          </div>
        )
      ) : (
        <>
          <ol className={`entry-list${list.isPlaceholderData ? ' entry-list--stale' : ''}`} aria-busy={list.isFetching}>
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

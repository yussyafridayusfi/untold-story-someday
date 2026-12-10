import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

export const CALENDAR_KEY = ['calendar'];

/** { month, days: [{ date, entryCount, entries: [...], letterCount }] }: only days with something on them. */
export function useCalendarMonth(month) {
  return useQuery({
    queryKey: [...CALENDAR_KEY, month],
    queryFn: ({ signal }) => api(`/calendar?month=${month}`, { signal }),
    staleTime: 30_000,
  });
}

/**
 * The mood a day is tinted with: the strongest feeling written that day (highest intensity),
 * the latest entry winning a tie. Null when no entry that day has a mood.
 */
export function dominantMood(entries) {
  let best = null;
  for (const entry of entries) {
    if (entry.mood && (!best || entry.moodIntensity >= best.moodIntensity)) best = entry;
  }
  return best?.mood ?? null;
}

/** Distinct moods of a day, in the order they were first written. */
export function dayMoods(entries) {
  const seen = new Map();
  for (const entry of entries) if (entry.mood && !seen.has(entry.mood.id)) seen.set(entry.mood.id, entry.mood);
  return [...seen.values()];
}

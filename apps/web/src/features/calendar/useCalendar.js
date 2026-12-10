import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

export const CALENDAR_KEY = ['calendar'];

/**
 * { month, days: [{ date, entryCount, entries, checkinCount, checkins, latestMood, letterCount }] }:
 * only days with something on them.
 */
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

import { moodWeight } from '../companion/script.js';
import { dominantMood } from './useCalendar.js';

// A flower grows bigger with each memory written that day, up to this many.
export const MAX_BLOOM = 3;

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * What grows on a day of the Memory garden.
 * - flower: the day has memories. Its colour is the dominant mood of those memories, else the day's
 *   latest check-in mood, else none (a plain flower). It grows with each memory, up to MAX_BLOOM.
 * - seed: only check-ins, tinted with the latest mood if one was named.
 * - soil: nothing yet. Plain, never marked as missed.
 */
export function plantFor(day) {
  if (day?.entryCount) {
    return {
      kind: 'flower',
      mood: dominantMood(day.entries) ?? day.latestMood ?? null,
      size: Math.min(day.entryCount, MAX_BLOOM),
    };
  }
  if (day?.checkinCount) return { kind: 'seed', mood: day.latestMood ?? null, size: 1 };
  return { kind: 'soil', mood: null, size: 0 };
}

/** True when anything on the day was felt as heavy, so the day panel offers support. */
export function isHeavyDay(day) {
  if (!day) return false;
  const moods = [...(day.entries ?? []), ...(day.checkins ?? [])].map((item) => item.mood);
  return moods.some((mood) => mood && moodWeight(mood) === 'heavy');
}

/**
 * The line under the page title. `when` is 'past', 'current' or 'future' relative to today's month.
 * Counts what grew; an empty month is simply quiet.
 */
export function gardenSummary(days, monthLabel, when) {
  const bloomed = days.filter((d) => d.entryCount > 0).length;
  const seeds = days.filter((d) => !d.entryCount && d.checkinCount > 0).length;
  const period = when === 'current' ? 'this month' : `in ${monthLabel}`;

  if (bloomed) {
    const line = `Your garden bloomed on ${plural(bloomed, 'day', 'days')} ${period}`;
    return seeds ? `${line}, and ${plural(seeds, 'seed is', 'seeds are')} planted.` : `${line}.`;
  }
  if (seeds) return `${plural(seeds, 'seed', 'seeds')} planted ${period}.`;
  if (when === 'current') return 'The soil is ready. Plant a memory whenever you like.';
  if (when === 'future') return `Nothing planted in ${monthLabel} yet.`;
  return `A quiet month in the garden.`;
}

/** What a screen reader hears for a day button. */
export function gardenDayLabel({ dateLabel, day, isToday }) {
  const parts = [dateLabel];
  if (isToday) parts.push('today');
  const plant = plantFor(day);
  if (plant.kind === 'flower') {
    const names = [...new Set(day.entries.filter((e) => e.mood).map((e) => e.mood.name))];
    parts.push(`a flower, ${plural(day.entryCount, 'memory', 'memories')}${names.length ? ` (${names.join(', ')})` : ''}`);
  } else if (plant.kind === 'seed') {
    parts.push('a seed');
  } else {
    parts.push('nothing planted');
  }
  if (day?.checkinCount) {
    parts.push(plural(day.checkinCount, 'check-in', 'check-ins') + (day.latestMood ? ` (${day.latestMood.name})` : ''));
  }
  if (day?.letterCount) parts.push(plural(day.letterCount, 'letter due', 'letters due'));
  return parts.join(', ');
}

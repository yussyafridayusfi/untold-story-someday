import { describe, expect, it } from 'vitest';
import { MAX_BLOOM, gardenDayLabel, gardenSummary, isHeavyDay, plantFor } from './garden.js';

const calm = { id: 'm1', name: 'Calm', color: '#9ec5b8' };
const sad = { id: 'm2', name: 'Sad', color: '#8aa1c9' };
const tired = { id: 'm3', name: 'Tired', color: '#c9b78a' };

const entry = (mood, moodIntensity = 3) => ({ id: Math.random().toString(36), mood, moodIntensity });
const checkin = (mood) => ({ id: Math.random().toString(36), mood });
const day = ({ entries = [], checkins = [], latestMood = null, letterCount = 0 } = {}) => ({
  date: '2026-12-05',
  entryCount: entries.length,
  entries,
  checkinCount: checkins.length,
  checkins,
  latestMood,
  letterCount,
});

describe('plantFor', () => {
  it('grows a flower in the dominant mood of the memories', () => {
    const plant = plantFor(day({ entries: [entry(calm, 2), entry(sad, 5)] }));
    expect(plant).toEqual({ kind: 'flower', mood: sad, size: 2 });
  });

  it('caps the flower size', () => {
    const many = Array.from({ length: 7 }, () => entry(calm));
    expect(plantFor(day({ entries: many })).size).toBe(MAX_BLOOM);
  });

  it("falls back to the day's check-in mood, then to a plain flower", () => {
    expect(plantFor(day({ entries: [entry(null)], checkins: [checkin(tired)], latestMood: tired })).mood).toBe(tired);
    expect(plantFor(day({ entries: [entry(null)] }))).toEqual({ kind: 'flower', mood: null, size: 1 });
  });

  it('shows a seed for a day with only check-ins', () => {
    expect(plantFor(day({ checkins: [checkin(calm)], latestMood: calm }))).toEqual({ kind: 'seed', mood: calm, size: 1 });
  });

  it('leaves soil for an empty day, or a day with only a letter', () => {
    expect(plantFor(undefined).kind).toBe('soil');
    expect(plantFor(day({ letterCount: 1 })).kind).toBe('soil');
  });
});

describe('isHeavyDay', () => {
  it('notices a heavy mood in a memory or a check-in', () => {
    expect(isHeavyDay(day({ entries: [entry(sad)] }))).toBe(true);
    expect(isHeavyDay(day({ checkins: [checkin(sad)] }))).toBe(true);
    expect(isHeavyDay(day({ entries: [entry(calm)], checkins: [checkin(tired)] }))).toBe(false);
    expect(isHeavyDay(undefined)).toBe(false);
  });
});

describe('gardenSummary', () => {
  const bloom = day({ entries: [entry(calm)] });
  const seed = day({ checkins: [checkin(calm)] });
  const letterOnly = day({ letterCount: 1 });

  it('counts the days that bloomed', () => {
    expect(gardenSummary([bloom, bloom, letterOnly], 'December 2026', 'current')).toBe(
      'Your garden bloomed on 2 days this month.',
    );
    expect(gardenSummary([bloom], 'November 2026', 'past')).toBe('Your garden bloomed on 1 day in November 2026.');
  });

  it('mentions seeds alongside or on their own', () => {
    expect(gardenSummary([bloom, seed], 'December 2026', 'current')).toBe(
      'Your garden bloomed on 1 day this month, and 1 seed is planted.',
    );
    expect(gardenSummary([seed, seed], 'December 2026', 'current')).toBe('2 seeds planted this month.');
  });

  it('keeps an empty month gentle', () => {
    for (const when of ['past', 'current', 'future']) {
      const line = gardenSummary([letterOnly], 'June 2026', when);
      expect(line).not.toMatch(/miss|streak|no entries|nothing written/i);
    }
  });
});

describe('gardenDayLabel', () => {
  it('describes what grew, check-ins and letters', () => {
    const label = gardenDayLabel({
      dateLabel: 'Saturday, December 5, 2026',
      day: day({ entries: [entry(calm), entry(calm)], checkins: [checkin(sad)], latestMood: sad, letterCount: 1 }),
      isToday: true,
    });
    expect(label).toBe(
      'Saturday, December 5, 2026, today, a flower, 2 memories (Calm), 1 check-in (Sad), 1 letter due',
    );
  });

  it('says an empty day has nothing planted', () => {
    expect(gardenDayLabel({ dateLabel: 'Monday', day: undefined, isToday: false })).toBe('Monday, nothing planted');
  });
});

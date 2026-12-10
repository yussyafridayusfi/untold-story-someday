import { describe, expect, it } from 'vitest';
import { buildNode, fill, moodWeight } from './script.js';

const mood = (name, id = name) => ({ id, name, emoji: '•' });
const MOODS = ['Happy', 'Calm', 'Grateful', 'Tired', 'Sad', 'Anxious', 'Angry', 'Hopeful'].map((n) => mood(n));

const ctx = (over = {}) => ({
  name: 'Sky',
  companionName: 'Mochi',
  timeOfDay: 'afternoon',
  daysAway: 0,
  todayMood: null,
  lettersReady: 0,
  memories: 0,
  moods: MOODS,
  ...over,
});

describe('moodWeight', () => {
  it('sorts default moods by feel and treats custom ones as in between', () => {
    expect(moodWeight(mood('Happy'))).toBe('light');
    expect(moodWeight(mood('overwhelmed'))).toBe('heavy');
    expect(moodWeight(mood('Hopeful'))).toBe('neutral');
    expect(moodWeight(null)).toBe('neutral');
  });
});

describe('heavy branches always offer support', () => {
  it('after a heavy check-in', () => {
    const node = buildNode('after', { mood: mood('Sad') }, ctx());
    expect(node.choices.some((c) => c.action?.type === 'support')).toBe(true);
  });

  it('while just sitting together', () => {
    const node = buildNode('stay', null, ctx());
    expect(node.choices.some((c) => c.action?.type === 'support')).toBe(true);
  });

  it('light and in-between moods never jump to the support sheet', () => {
    for (const name of ['Happy', 'Tired', 'Hopeful']) {
      const node = buildNode('after', { mood: mood(name) }, ctx());
      expect(node.choices.some((c) => c.action?.type === 'support')).toBe(false);
    }
  });
});

describe('how are you', () => {
  it('offers the four families, in order', () => {
    const node = buildNode('howAreYou', null, ctx());
    expect(node.choices.map((c) => c.go)).toEqual(['pick:light', 'pick:neutral', 'pick:all', 'pick:heavy']);
  });

  it('lists only fitting moods, then a way out to all of them', () => {
    const node = buildNode('pick:heavy', null, ctx());
    const picked = node.choices.filter((c) => c.go === 'strength').map((c) => c.data.mood.name);
    expect(picked).toEqual(['Sad', 'Anxious', 'Angry']);
    expect(node.choices.at(-1).go).toBe('pick:all');
  });

  it('falls back to every mood when none fit (all moods custom)', () => {
    const custom = [mood('Sparkly'), mood('Foggy')];
    const node = buildNode('pick:light', null, ctx({ moods: custom }));
    expect(node.choices.filter((c) => c.go === 'strength')).toHaveLength(2);
  });

  it('turns a strength into a check-in for that mood', () => {
    const sad = mood('Sad', 'm1');
    const node = buildNode('strength', { mood: sad }, ctx());
    expect(node.choices.map((c) => c.action)).toEqual([
      { type: 'checkin', moodId: 'm1', intensity: 2 },
      { type: 'checkin', moodId: 'm1', intensity: 3 },
      { type: 'checkin', moodId: 'm1', intensity: 5 },
    ]);
  });
});

describe('greetings', () => {
  it('welcomes someone back after a long time without counting the days', () => {
    const node = buildNode('greeting', null, ctx({ daysAway: 30 }));
    expect(node.text).not.toMatch(/\d/);
    expect(node.text).not.toMatch(/miss(ed)? (a|any|some) day/i);
  });

  it('leads to the tower when a letter is ready', () => {
    const node = buildNode('greeting', null, ctx({ lettersReady: 1 }));
    expect(node.choices[0].action).toEqual({ type: 'walk', place: 'attic' });
  });
});

describe('celebrations', () => {
  it('cheer on a light day and stay quiet on a heavy one', () => {
    const light = buildNode('celebrate:first_checkin', null, ctx({ todayMood: { mood: mood('Happy') } }));
    const heavy = buildNode('celebrate:first_checkin', null, ctx({ todayMood: { mood: mood('Sad') } }));
    expect(light.choices[0].label).toBe('Yay!');
    expect(heavy.choices[0].label).not.toBe('Yay!');
    expect(heavy.mood).toBeUndefined();
  });
});

it('fills in names', () => {
  expect(fill('Hi {name}, I am {companion}.', ctx())).toBe('Hi Sky, I am Mochi.');
});

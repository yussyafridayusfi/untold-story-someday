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
  it('offers the four families, then own words', () => {
    const node = buildNode('howAreYou', null, ctx());
    expect(node.choices.map((c) => c.go)).toEqual(['pick:light', 'pick:neutral', 'pick:all', 'pick:heavy', 'ownWords']);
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

describe('in my own words', () => {
  it('is offered next to the four families', () => {
    const node = buildNode('howAreYou', null, ctx());
    expect(node.choices.at(-1).go).toBe('ownWords');
  });

  it('asks for words and sends them on to be heard', () => {
    const node = buildNode('ownWords', null, ctx());
    expect(node.input.submit.go).toBe('heard');
    expect(node.input.maxLength).toBe(280);
  });

  it('keeps the words alone, or with a feeling, and always offers support', () => {
    const data = { note: 'work is a lot' };
    const heard = buildNode('heard', data, ctx());
    expect(heard.choices.find((c) => c.action?.type === 'checkin').action).toEqual({ type: 'checkin', note: 'work is a lot' });
    expect(heard.choices.some((c) => c.action?.type === 'support')).toBe(true);

    const pickChoice = heard.choices.find((c) => c.go === 'pick:all');
    const pick = buildNode('pick:all', pickChoice.data, ctx());
    const sad = pick.choices.find((c) => c.data?.mood?.name === 'Sad');
    const strength = buildNode('strength', sad.data, ctx());
    expect(strength.choices[0].action).toMatchObject({ moodId: 'Sad', note: 'work is a lot' });
  });

  it('after words alone, offers to keep writing with them', () => {
    const node = buildNode('after', { note: 'work is a lot' }, ctx());
    const write = node.choices.find((c) => c.action?.type === 'write');
    expect(write.action.draft).toBe('work is a lot');
    expect(write.action.moodId).toBeUndefined();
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

describe('places', () => {
  // The menu only lists the island and Settings, so every building has to offer its pages.
  it('offers a way into every page from its building', () => {
    const goesTo = (place) =>
      buildNode(`place:${place}`, null, ctx())
        .choices.map((c) => c.action)
        .filter((a) => a?.type === 'go')
        .map((a) => a.to);
    expect(goesTo('study')).toEqual(['/journal']);
    expect(buildNode('place:study', null, ctx()).choices[0].action).toEqual({ type: 'write' });
    expect(goesTo('garden')).toEqual(['/calendar']);
    expect(goesTo('paint')).toEqual(['/moods']);
    expect(goesTo('attic')).toEqual(['/letters']);
  });
});

it('fills in names', () => {
  expect(fill('Hi {name}, I am {companion}.', ctx())).toBe('Hi Sky, I am Mochi.');
});

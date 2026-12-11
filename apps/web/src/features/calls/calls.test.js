import { describe, expect, test } from 'vitest';
import { READY_CALLS, callSteps, formatCallTime, pickRecording, treasureField } from './calls.js';
import { driveAudioUrl, drivePreviewUrl, parseDriveLink, playbackSteps } from './drive.js';

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';

describe('parseDriveLink', () => {
  test('reads the id from each share-link shape', () => {
    expect(parseDriveLink(`https://drive.google.com/file/d/${ID}/view?usp=sharing`)).toBe(ID);
    expect(parseDriveLink(`https://drive.google.com/file/d/${ID}/view?usp=drive_link`)).toBe(ID);
    expect(parseDriveLink(`  https://drive.google.com/open?id=${ID}  `)).toBe(ID);
    expect(parseDriveLink(`https://drive.google.com/uc?export=download&id=${ID}`)).toBe(ID);
  });

  test('says no to anything else', () => {
    expect(parseDriveLink('')).toBeNull();
    expect(parseDriveLink(undefined)).toBeNull();
    expect(parseDriveLink(ID)).toBeNull();
    expect(parseDriveLink(`https://example.com/file/d/${ID}/view`)).toBeNull();
    expect(parseDriveLink('https://drive.google.com/drive/folders/1WxzJQ7WijA-gVP_t3kIE0bULrsTgnD1L')).toBeNull();
    expect(parseDriveLink(`https://drive.google.com/file/d/${ID}x<script>/view`)).toBeNull();
  });
});

describe('playbackSteps (which player to try, and what comes next if it fails)', () => {
  test('our player first, then Drive’s own', () => {
    expect(playbackSteps(ID)).toEqual([
      { kind: 'audio', url: `https://drive.google.com/uc?export=download&id=${ID}` },
      { kind: 'embed', url: `https://drive.google.com/file/d/${ID}/preview` },
    ]);
    expect(driveAudioUrl(ID)).toBe(playbackSteps(ID)[0].url);
    expect(drivePreviewUrl(ID)).toBe(playbackSteps(ID)[1].url);
  });

  test('no file, nothing to play', () => {
    expect(playbackSteps(null)).toEqual([]);
    expect(playbackSteps()).toEqual([]);
  });
});

const file = (id, name) => ({ id, name });
const FOLDER = [
  file('a', 'cant-sleep.mp3'),
  file('b', 'cant-sleep-2.m4a'),
  file('c', 'hello.mp3'),
  file('d', 'good morning.wav'),
];

describe('pickRecording (a random recording from the shared folder)', () => {
  test('a chest plays the recordings named for it', () => {
    expect(pickRecording('cant-sleep', FOLDER, { random: () => 0 }).id).toBe('a');
    expect(pickRecording('cant-sleep', FOLDER, { random: () => 0.99 }).id).toBe('b');
  });

  test('other chests play the recordings named for no chest', () => {
    const picks = new Set([0, 0.3, 0.6, 0.99].map((r) => pickRecording('a-burden', FOLDER, { random: () => r }).id));
    expect([...picks].sort()).toEqual(['c', 'd']);
  });

  test('with only chest-named recordings, any of them will do', () => {
    expect(pickRecording('too-much', [file('a', 'cant-sleep.mp3')], { random: () => 0.5 }).id).toBe('a');
  });

  test('a single recording is enough for every chest', () => {
    for (const c of READY_CALLS) expect(pickRecording(c.key, [file('x', 'voice.mp3')]).id).toBe('x');
  });

  test('skips what was just played while there is something else', () => {
    expect(pickRecording('a-burden', FOLDER, { played: ['c'], random: () => 0 }).id).toBe('d');
    expect(pickRecording('a-burden', FOLDER, { played: ['c', 'd'], random: () => 0 }).id).toBe('c');
  });

  test('an empty folder gives nothing', () => {
    expect(pickRecording('cant-sleep', [])).toBeNull();
    expect(pickRecording('cant-sleep', undefined)).toBeNull();
  });
});

describe('treasureField and callSteps', () => {
  test('ready-made chests first, then your own, each knowing if it was opened', () => {
    const field = treasureField({
      own: [{ id: 'abc', title: 'From Mum', callerName: 'Mum', driveFileId: ID }],
      opened: ['cant-sleep', 'user:abc'],
      recordings: FOLDER,
    });
    expect(field.map((c) => c.key)).toEqual([...READY_CALLS.map((c) => c.key), 'user:abc']);
    expect(field.find((c) => c.key === 'cant-sleep').opened).toBe(true);
    expect(field.find((c) => c.key === 'a-burden').opened).toBe(false);
    expect(field.every((c) => c.playable)).toBe(true);
    expect(field.at(-1)).toMatchObject({ own: true, caller: 'Mum', topic: 'From Mum', opened: true });
    expect(callSteps(field.at(-1), FOLDER, [])[0].url).toBe(driveAudioUrl(ID));
  });

  test('with an empty folder the ready-made chests wait, and your own still play', () => {
    const field = treasureField({ own: [{ id: 'abc', title: 'Hi', callerName: 'Me', driveFileId: ID }] });
    expect(field.filter((c) => c.playable).map((c) => c.key)).toEqual(['user:abc']);
    expect(callSteps(field[0], [], [])).toEqual([]);
  });

  test('a ready-made chest plays a recording from the folder', () => {
    const steps = callSteps({ key: 'cant-sleep', own: false }, FOLDER, ['a']);
    expect(steps[0]).toEqual({ kind: 'audio', url: driveAudioUrl('b'), fileId: 'b' });
  });

  test('ready-made keys are safe to store', () => {
    for (const c of READY_CALLS) expect(c.key).toMatch(/^[a-z][a-z0-9-]{0,39}$/);
    expect(new Set(READY_CALLS.map((c) => c.key)).size).toBe(READY_CALLS.length);
  });
});

test('formatCallTime', () => {
  expect(formatCallTime(0)).toBe('0:00');
  expect(formatCallTime(65.9)).toBe('1:05');
  expect(formatCallTime(NaN)).toBe('0:00');
  expect(formatCallTime(Infinity)).toBe('0:00');
});

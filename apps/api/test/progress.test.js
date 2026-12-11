// Integration tests for check-ins, quests, achievements, the home aggregate and the letter unlock.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { db } from '../src/db/index.js';
import { achievements, journalEntries, letters } from '../src/db/schema.js';
import { signedInClient, useTestServer } from './helpers.js';

useTestServer();

// Accounts are registered in Asia/Jakarta (UTC+7), see helpers.js.
const jakartaToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const daysBefore = (date, n) => new Date(Date.parse(date) - n * 86_400_000).toISOString().slice(0, 10);

let alice;
let bob;
let calm;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
  calm = (await alice.get('/moods')).json.items.find((m) => m.name === 'Calm');
});

const questMap = (quests) => Object.fromEntries(quests.map((q) => [q.key, q.done]));

describe('check-ins', () => {
  test('a check-in lands on the user\'s today and completes the mood quest', async () => {
    const before = await alice.get('/progress');
    assert.equal(before.status, 200, JSON.stringify(before.json));
    assert.deepEqual(questMap(before.json.quests), { check_mood: false, write_memory: false, reflect: false });

    const r = await alice.post('/checkins', { moodId: calm.id, intensity: 4, note: '  rainy but fine ' });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.checkin.checkinDate, jakartaToday());
    assert.equal(r.json.checkin.note, 'rainy but fine');
    assert.equal(r.json.checkin.mood.name, 'Calm');
    assert.deepEqual(r.json.earned, ['first_checkin']);

    assert.equal(questMap((await alice.get('/progress')).json.quests).check_mood, true);
  });

  test('validates the mood and levels', async () => {
    const bobMood = (await bob.get('/moods')).json.items[0];
    const r = await alice.post('/checkins', { moodId: bobMood.id, intensity: 9 });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path).sort(), ['intensity']);
    const other = await alice.post('/checkins', { moodId: bobMood.id });
    assert.equal(other.status, 400, "someone else's mood");
  });

  test('can be just the person\'s own words, but not empty', async () => {
    const words = await alice.post('/checkins', { note: 'A lot on my mind about work.' });
    assert.equal(words.status, 201, JSON.stringify(words.json));
    assert.equal(words.json.checkin.mood, null);
    assert.equal(words.json.checkin.note, 'A lot on my mind about work.');

    const empty = await alice.post('/checkins', { note: '   ' });
    assert.equal(empty.status, 400);
    assert.deepEqual(empty.json.issues.map((i) => i.path), ['note']);

    // Words alone don't replace today's mood on the island.
    assert.equal((await alice.get('/home')).json.todayMood.mood.name, 'Calm');
  });

  test('are private to their owner', async () => {
    const mine = (await alice.get('/checkins')).json.items;
    assert.ok(mine.length >= 1);
    assert.equal((await bob.get('/checkins')).json.items.length, 0);
    assert.equal((await bob.del(`/checkins/${mine[0].id}`)).status, 404);
  });
});

describe('quests and achievements', () => {
  test('writing completes the memory quest, and a prompt completes reflect', async () => {
    const r = await alice.post('/entries', { entryDate: jakartaToday(), title: 'Rain', content: 'Tea by the window' });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    let quests = questMap((await alice.get('/progress')).json.quests);
    assert.equal(quests.write_memory, true);
    assert.equal(quests.reflect, false);

    const edited = await alice.patch(`/entries/${r.json.id}`, { promptKey: 'small_good_thing' });
    assert.equal(edited.status, 200, JSON.stringify(edited.json));
    assert.equal(edited.json.promptKey, 'small_good_thing');
    quests = questMap((await alice.get('/progress')).json.quests);
    assert.equal(quests.reflect, true);

    assert.equal((await alice.patch(`/entries/${r.json.id}`, { promptKey: 'Not A Key!' })).status, 400);
  });

  test('achievements are awarded once and stay unseen until marked', async () => {
    const progress = (await alice.get('/progress')).json;
    const byKey = Object.fromEntries(progress.achievements.map((a) => [a.key, a]));
    assert.equal(byKey.first_memory.earned, true);
    assert.equal(byKey.first_memory.seen, false);
    assert.equal(byKey.first_week.earned, false);
    assert.ok(progress.decorations.includes('desk_lamp'));

    const seen = await alice.post('/progress/achievements/seen', { keys: ['first_memory', 'first_checkin'] });
    assert.equal(seen.status, 204);
    const after = Object.fromEntries((await alice.get('/progress')).json.achievements.map((a) => [a.key, a]));
    assert.equal(after.first_memory.seen, true);

    assert.equal((await alice.post('/progress/achievements/seen', { keys: ['made_up'] })).status, 400);
  });

  test('first week counts different days, not days in a row', async () => {
    const today = jakartaToday();
    // Six more scattered days (with gaps), making seven different days in all.
    for (const n of [2, 5, 9, 11, 13, 20]) {
      await alice.post('/entries', { entryDate: daysBefore(today, n), content: `Day ${n}` });
    }
    const byKey = Object.fromEntries((await alice.get('/progress')).json.achievements.map((a) => [a.key, a]));
    assert.equal(byKey.first_week.earned, true);
  });

  test('progress made before achievements existed is caught up quietly', async () => {
    const carol = await signedInClient();
    // Insert straight into the table, as if written before this feature.
    await db.insert(journalEntries).values({ userId: carol.json.user.id, entryDate: '2026-01-05', content: 'Old' });
    const progress = (await carol.get('/progress')).json;
    const first = progress.achievements.find((a) => a.key === 'first_memory');
    assert.equal(first.earned, true);
    assert.equal(first.seen, true, 'backfilled awards are not celebrated');
  });

  test('another user\'s progress is separate', async () => {
    const progress = (await bob.get('/progress')).json;
    assert.ok(progress.achievements.every((a) => !a.earned));
    assert.ok(progress.quests.every((q) => !q.done));
  });
});

describe('home', () => {
  test('tells the story so far', async () => {
    const r = await alice.get('/home');
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const home = r.json;
    const today = jakartaToday();
    assert.equal(home.today, today);
    assert.ok([365, 366].includes(home.daysInYear));
    const startOfYear = Date.UTC(Number(today.slice(0, 4)), 0, 1);
    assert.equal(home.dayOfYear, Math.round((Date.parse(today) - startOfYear) / 86_400_000) + 1);
    // Six earlier days with entries, so today is chapter seven.
    assert.equal(home.chapter, 7);
    assert.equal(home.chapterTitle, 'Rain');
    assert.equal(home.daysAway, 2);
    assert.equal(home.todayMood.mood.name, 'Calm');
    assert.equal(home.todayMood.intensity, 4);
    assert.equal(home.journey.length, 14);
    assert.equal(home.journey.at(-1).date, today);
    assert.equal(home.journey.at(-1).mood.name, 'Calm');
    assert.equal(home.journey.at(-2).mood, null, 'a quiet day is just empty');
    assert.equal(home.recent.length, 4);
    assert.equal(home.recent[0].title, 'Rain');
    assert.equal(home.memories, 7);
    assert.ok(home.decorations.includes('flower_beds'));
  });

  test('a brand-new account starts at chapter one', async () => {
    const dan = await signedInClient();
    const home = (await dan.get('/home')).json;
    assert.equal(home.chapter, 1);
    assert.equal(home.chapterTitle, null);
    assert.equal(home.daysAway, null);
    assert.equal(home.todayMood, null);
    assert.deepEqual(home.recent, []);
    assert.deepEqual(home.unseenAchievements, []);
  });
});

describe('time capsule', () => {
  test('a letter unlocks in the app on its day and records its first opening', async () => {
    const draft = (await alice.post('/letters', { subject: 'Hi', body: 'Dear me' })).json;
    const tooSoon = await alice.post(`/letters/${draft.id}/open`);
    assert.equal(tooSoon.status, 409);

    // Sealed with no email at all, then moved into the past as if its day had come.
    const sealed = await alice.post(`/letters/${draft.id}/schedule`, {
      deliverAt: new Date(Date.now() + 72 * 3600_000).toISOString(),
    });
    assert.equal(sealed.status, 200, JSON.stringify(sealed.json));
    await db
      .update(letters)
      .set({ deliverAt: new Date(Date.now() - 60_000) })
      .where(eq(letters.id, draft.id));

    assert.equal((await alice.get('/home')).json.lettersReady, 1);
    // Still waiting on the island after its email copy went out, or couldn't.
    for (const status of ['sent', 'failed']) {
      await db.update(letters).set({ status }).where(eq(letters.id, draft.id));
      assert.equal((await alice.get('/home')).json.lettersReady, 1, status);
    }
    const opened = await alice.post(`/letters/${draft.id}/open`);
    assert.equal(opened.status, 200, JSON.stringify(opened.json));
    assert.equal(opened.json.body, 'Dear me');
    assert.ok(opened.json.openedAt);
    assert.equal((await alice.get('/home')).json.lettersReady, 0);

    const again = await alice.post(`/letters/${draft.id}/open`);
    assert.equal(again.json.openedAt, opened.json.openedAt, 'the first opening is kept');

    const [award] = await db
      .select()
      .from(achievements)
      .where(and(eq(achievements.userId, alice.json.user.id), eq(achievements.key, 'letter_opened')));
    assert.ok(award);
    assert.equal((await bob.post(`/letters/${draft.id}/open`)).status, 404);
  });
});

describe('settings', () => {
  test('stores the companion and personal touches', async () => {
    const r = await alice.patch('/settings', {
      companionKind: 'fox',
      companionName: ' Mochi ',
      accent: 'lavender',
      questsEnabled: false,
      supportContact: 'Dina, 0812 000 000',
    });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.settings.companionKind, 'fox');
    assert.equal(r.json.settings.companionName, 'Mochi');
    assert.equal(r.json.settings.accent, 'lavender');
    assert.equal(r.json.settings.questsEnabled, false);
    assert.equal((await alice.get('/auth/me')).json.settings.companionName, 'Mochi');
    assert.equal((await alice.patch('/settings', { companionKind: 'dragon' })).status, 400);
  });

  test('the island switches and the support contact can be turned off and cleared', async () => {
    const off = await alice.patch('/settings', { companionChatter: false, celebrationsEnabled: false });
    assert.equal(off.json.settings.companionChatter, false);
    assert.equal(off.json.settings.celebrationsEnabled, false);

    assert.equal((await alice.patch('/settings', { supportContact: '   ' })).json.settings.supportContact, null);
    assert.equal((await alice.patch('/settings', { supportContact: 'Sam' })).json.settings.supportContact, 'Sam');
    assert.equal((await alice.patch('/settings', { supportContact: null })).json.settings.supportContact, null);
    assert.equal((await alice.patch('/settings', { supportContact: 'x'.repeat(201) })).status, 400);
  });

  test('rejects an unknown accent or an empty companion name, and changes only your own settings', async () => {
    assert.equal((await alice.patch('/settings', { accent: 'neon' })).status, 400);
    assert.equal((await alice.patch('/settings', { companionName: '   ' })).status, 400);
    await alice.patch('/settings', { accent: 'rose' });
    assert.notEqual((await bob.get('/settings')).json.settings.accent, 'rose');
  });
});

describe('your collection', () => {
  test('lists every achievement, earned or not, with the decoration each one gives', async () => {
    const fresh = await signedInClient();
    const { achievements } = (await fresh.get('/progress')).json;
    assert.equal(achievements.length, 11);
    assert.ok(achievements.every((a) => a.decoration && a.earned === false && a.earnedAt === null));

    await fresh.post('/checkins', { note: 'Hello' });
    const after = (await fresh.get('/progress')).json.achievements.find((a) => a.key === 'first_checkin');
    assert.equal(after.earned, true);
    assert.ok(after.earnedAt);
    assert.equal(after.decoration, 'window_lamp');
  });
});

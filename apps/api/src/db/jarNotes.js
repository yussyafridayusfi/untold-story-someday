// The curated notes in the jar house, which anyone can pick. Edit this list to add or change notes:
// the API upserts it by `key` every time it starts, locally and on deploy.
//
// - key: a short stable name. Don't rename one once it's live (the row is matched by it).
// - body: the note itself, up to 400 characters. Line breaks are kept.
// - source: where the idea comes from, up to 120 characters, shown as "Source: …".
import { sql } from 'drizzle-orm';
import { jarNotes } from './schema.js';

export const CURATED_NOTES = [
  {
    key: 'different-timeline',
    body: "You're not late. You're living a different timeline.\nYour progress doesn't have to look like someone else's.",
    source: 'Social comparison and self-compassion research',
  },
  {
    key: 'rest-is-productive',
    body: 'Resting is not falling behind.\nA tired mind heals the same way a tired body does: slowly, and with care.',
    source: 'Research on rest, sleep and recovery',
  },
  {
    key: 'feelings-are-visitors',
    body: "Feelings are visitors, not residents.\nThis one came in, and in time it will leave.",
    source: 'Mindfulness and emotion regulation research',
  },
  {
    key: 'talk-like-a-friend',
    body: "Talk to yourself the way you'd talk to a friend who's having a hard day.",
    source: 'Self-compassion research',
  },
  {
    key: 'small-steps',
    body: 'Small steps count.\nOne glass of water, one open window, one message sent. That is a day moving forward.',
    source: 'Behavioural activation in therapy',
  },
  {
    key: 'ask-for-help',
    body: "Asking for help is a skill, not a weakness.\nThe people who love you would rather know.",
    source: 'Research on social support and help-seeking',
  },
  {
    key: 'name-it',
    body: 'Naming a feeling can make it a little quieter.\nTry: "Right now, I feel…"',
    source: 'Affect labelling research',
  },
  {
    key: 'good-enough',
    body: "Good enough is good enough.\nYou don't have to earn rest by being perfect first.",
    source: 'Research on perfectionism and well-being',
  },
  {
    key: 'not-your-thoughts',
    body: "You are not your thoughts.\nYou're the one who notices them, like clouds passing a window.",
    source: 'Acceptance and commitment therapy',
  },
  {
    key: 'three-good-things',
    body: 'Before sleep, think of three small things that went okay today.\nThey can be tiny. Tiny counts.',
    source: 'Positive psychology: the "three good things" exercise',
  },
  {
    key: 'breathe-out',
    body: 'Breathe in for four, out for six.\nA longer breath out tells your body it is safe.',
    source: 'Research on slow breathing and the nervous system',
  },
  {
    key: 'outside-for-ten',
    body: 'Ten minutes outside, even on a grey day, can soften a heavy mood.',
    source: 'Research on nature, daylight and mood',
  },
  {
    key: 'not-alone',
    body: "Whatever you're carrying, someone, somewhere, has carried something like it and found their way through.",
    source: 'Common humanity, a part of self-compassion',
  },
  {
    key: 'progress-not-straight',
    body: "Healing isn't a straight line.\nA hard day after good days is part of the path, not the end of it.",
    source: 'Research on recovery and setbacks',
  },
  {
    key: 'you-showed-up',
    body: 'You opened this jar today.\nThat means some part of you is still looking after you.',
    source: 'Motivational interviewing: noticing small changes',
  },
  {
    key: 'kind-to-body',
    body: 'Have you eaten, had some water, moved a little?\nLooking after your body is looking after your mind.',
    source: 'Research on the mind–body connection',
  },
];

/** Puts the curated notes in the database, updating any that changed. Safe to run on every start. */
export async function seedJarNotes(db) {
  if (!CURATED_NOTES.length) return;
  await db
    .insert(jarNotes)
    .values(CURATED_NOTES.map(({ key, body, source }) => ({ key, body, source })))
    .onConflictDoUpdate({
      target: jarNotes.key,
      set: { body: sql`excluded.body`, source: sql`excluded.source` },
    });
}

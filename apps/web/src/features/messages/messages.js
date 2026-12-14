// Short, gentle notes for "Messages you may read" in the post office. Nothing here is saved or sent.
export const MESSAGES = [
  { key: 'rest', text: 'You don’t have to finish the day. Resting counts too.' },
  { key: 'small', text: 'Small steps still move you forward. Even one kind thing today is enough.' },
  { key: 'feelings', text: 'Feelings come and go like weather. This one will pass, even if it lingers.' },
  { key: 'asking', text: 'Asking for help is brave, not weak. You’re allowed to lean on people.' },
  { key: 'morning', text: 'Tomorrow is a fresh page. You can start it whenever you’re ready.' },
  { key: 'enough', text: 'You are doing better than you think. Being here, today, is enough.' },
  { key: 'water', text: 'Have you had some water and something to eat? Looking after your body helps your mind too.' },
  { key: 'proud', text: 'Think of one thing you got through before. You’re still here, and that’s a lot.' },
];

/** A random message, never the one just shown (`avoidKey`) while there's another to pick. */
export function pickMessage(avoidKey, random = Math.random, messages = MESSAGES) {
  const fresh = messages.filter((m) => m.key !== avoidKey);
  const pool = fresh.length ? fresh : messages;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

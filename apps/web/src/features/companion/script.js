import { HEAVY_PROMPTS, LIGHT_PROMPTS, pickPrompt } from '../entries/prompts.js';
import { ACHIEVEMENT_TEXT } from '../progress/achievements.js';

// The companion's lines. Plain data plus a little logic: each node is built from the story context
// (time of day, how long since the last visit, today's mood, the person's own moods) and returns
// { text, choices: [{ label, go?, data?, action? }], input? }. Text uses {name} and {companion}.
// A node with `input` asks for the person's own words; submitting goes to `input.submit.go` with
// { note } as its data, and the note travels with the choices after it into the check-in.
//
// Rules for writing lines here: never shame, never diagnose, never advise; quiet days are fine;
// every heavy branch offers support.

// Default moods by how they tend to feel. Custom moods count as "in between".
const WEIGHTS = {
  happy: 'light',
  grateful: 'light',
  excited: 'light',
  calm: 'light',
  content: 'light',
  motivated: 'light',
  tired: 'neutral',
  sad: 'heavy',
  anxious: 'heavy',
  angry: 'heavy',
  lonely: 'heavy',
  overwhelmed: 'heavy',
};
export const NOTE_MAX = 280;

export const moodWeight = (mood) => WEIGHTS[mood?.name?.toLowerCase()] ?? 'neutral';

/** Pick one of several lines without repeating the last one shown for that node in this tab. */
function vary(nodeId, lines) {
  if (typeof lines === 'string') return lines;
  const storageKey = `companion:last:${nodeId}`;
  let last = -1;
  try {
    last = Number(sessionStorage.getItem(storageKey) ?? -1);
  } catch {
    /* private mode: repeats are fine */
  }
  let index = Math.floor(Math.random() * lines.length);
  if (lines.length > 1 && index === last) index = (index + 1) % lines.length;
  try {
    sessionStorage.setItem(storageKey, String(index));
  } catch {
    /* ignore */
  }
  return lines[index];
}

function greetingLines(ctx) {
  const { timeOfDay, daysAway, todayMood, lettersReady } = ctx;
  if (daysAway !== null && daysAway >= 14) {
    return [
      "You're here! I kept the kettle warm the whole time. No need to explain anything.",
      "Oh, it's you! The island missed you. Come sit, there's no rush.",
    ];
  }
  if (lettersReady > 0) {
    return ["Psst... something in the tower is glowing. A letter from past you is ready to open."];
  }
  if (todayMood) {
    return [
      `Back again? You told me you felt ${todayMood.mood.name.toLowerCase()} earlier. How's it going now?`,
      'Hi again! The kettle is still warm.',
    ];
  }
  const byTime = {
    morning: ['Good morning, {name}! The dew is still on the grass.', "Morning! I saved you the sunny spot."],
    afternoon: ['Hey there! Beautiful afternoon, isn\'t it?', 'Oh, hi {name}! Perfect timing, I was just thinking about you.'],
    evening: ['Evening, {name}. The lamps are coming on.', 'Hi! The sky is going all pink. Come sit with me.'],
    night: ["Still up, {name}? I'm glad you're here. The island is quiet now.", 'Hello, night owl. The stars are out.'],
  };
  return byTime[timeOfDay] ?? byTime.afternoon;
}

const PLACE_LINES = {
  study: (ctx) => [
    ctx.memories > 0
      ? `The study. ${ctx.memories === 1 ? 'Your first memory is' : `All ${ctx.memories} of your memories are`} kept safe in here.`
      : 'The study. Empty notebooks, waiting for your first memory.',
    'The study smells like old paper and tea. Want to write something?',
  ],
  garden: (ctx) => [
    'The memory garden. Every day you write, something grows here.',
    ctx.memories > 0 ? 'Look how your garden is coming along. Want to walk through it?' : 'The soil is ready. Your first memory will plant the first seed.',
  ],
  paint: () => ['The paint shed. A colour for every feeling, even the tricky ones.', 'All your feelings have their own colours in here. Want to see them?'],
  attic: (ctx) => [
    ctx.lettersReady > 0
      ? "The tower! One of the letters is glowing. It's ready to be opened."
      : 'The tower keeps letters for future you. They wait here until their day comes.',
  ],
  phone: () => [
    'The phone booth. Some voicemails are waiting in here for the days you need them.',
    "If today is a lot, there's a voicemail in here that might help. No need to say anything back.",
  ],
  post: () => [
    'The post office. Notes from kind hands, waiting to be read whenever you like.',
    'Each one is picked at random. Want to read one?',
  ],
  jar: () => [
    'The jar house. A jar of little notes, some from kind strangers, some from you.',
    "Reach in and pick one. There's no wrong note to draw.",
  ],
  home: () => ["Home sweet home. Want to tell me how you're doing?", 'Our little house. Shall we have a chat?'],
};

const PLACE_GO = {
  study: { label: 'Go in and write', action: { type: 'write' } },
  garden: { label: 'Walk through the garden', action: { type: 'go', to: '/calendar' } },
  paint: { label: 'Go in', action: { type: 'go', to: '/moods' } },
  attic: { label: 'Climb the tower', action: { type: 'go', to: '/letters' } },
  phone: { label: 'Step inside', action: { type: 'go', to: '/calls' } },
  post: { label: 'Read a message', action: { type: 'go', to: '/messages' } },
  jar: { label: 'Pick a note', action: { type: 'go', to: '/jar' } },
};

// The study is also the way into the whole Memory collection, now that the menu doesn't list it.
const PLACE_MORE = {
  study: [{ label: 'Look through my memories', action: { type: 'go', to: '/journal' } }],
};

export function buildNode(id, data, ctx) {
  const [kind, arg] = id.split(':');

  switch (kind) {
    case 'celebrate': {
      const text = ACHIEVEMENT_TEXT[arg] ?? { line: 'Something new happened on the island!', gift: '' };
      // On a heavy day the gift is still named, but quietly.
      const heavy = moodWeight(ctx.todayMood?.mood) === 'heavy';
      return {
        mood: heavy ? undefined : 'happy',
        text: `${text.line} ${text.gift}`.trim(),
        choices: [{ label: heavy ? 'Thank you, {companion}' : 'Yay!', action: { type: 'next' } }],
      };
    }

    case 'greeting':
      return {
        text: vary('greeting', greetingLines(ctx)),
        choices: [
          ctx.lettersReady > 0 ? { label: "Let's go see!", action: { type: 'walk', place: 'attic' } } : null,
          { label: ctx.todayMood ? 'Let me check in again' : "Let's talk", go: 'howAreYou' },
          { label: 'Just looking around', go: 'wander' },
        ].filter(Boolean),
      };

    case 'howAreYou':
      return {
        mood: 'listening',
        text: vary('howAreYou', ['So... how are you feeling today?', 'How are you, really? No wrong answers here.']),
        choices: [
          { label: "I'm good!", go: 'pick:light' },
          { label: 'A bit tired...', go: 'pick:neutral' },
          { label: "It's complicated...", go: 'pick:all' },
          { label: 'Not good today...', go: 'pick:heavy' },
          { label: 'In my own words...', go: 'ownWords' },
        ],
      };

    case 'ownWords':
      return {
        mood: 'listening',
        text: vary('ownWords', [
          "Tell me anything. What's on your mind? I'll just listen.",
          "Go ahead, in your own words. There's no right way to say it.",
        ]),
        input: {
          label: "What's on your mind",
          placeholder: 'Write whatever you like...',
          maxLength: NOTE_MAX,
          submit: { label: 'Tell {companion}', go: 'heard' },
        },
        choices: [{ label: 'Back', go: 'howAreYou' }],
      };

    case 'heard':
      // The companion can't read the words, so it never guesses at them; support is always offered.
      return {
        mood: 'gentle',
        text: vary('heard', [
          "Thank you for telling me. I'll keep it safe with today. Does a feeling go with it?",
          "I'm really glad you said it. Want to give it a feeling, or keep it just as it is?",
        ]),
        choices: [
          { label: 'Pick a feeling', go: 'pick:all', data },
          { label: 'Just keep my words', action: { type: 'checkin', note: data.note }, data },
          { label: 'Find support', action: { type: 'support' } },
        ],
      };

    case 'pick': {
      const all = ctx.moods;
      const fitting = arg === 'all' ? all : all.filter((m) => moodWeight(m) === arg);
      const list = (fitting.length ? fitting : all).slice(0, arg === 'all' ? 8 : 5);
      const intro = {
        light: ['Yay! Which one fits best?', "I love that. What kind of good?"],
        neutral: ["That's okay. Which word is closest?", 'Mm. Which one feels right?'],
        heavy: ["Thank you for telling me. Which word is closest?", "I'm here. Can you name it?"],
        all: ['Feelings can be tangled. Pick the one that stands out.', 'Complicated is allowed. Which one is loudest?'],
      }[arg];
      return {
        mood: 'listening',
        text: vary(`pick:${arg}`, intro),
        moods: list,
        choices: [
          ...list.map((m) => ({ label: `${m.emoji} ${m.name}`, go: 'strength', data: { ...data, mood: m } })),
          arg !== 'all' ? { label: 'Something else...', go: 'pick:all', data } : null,
        ].filter(Boolean),
      };
    }

    case 'strength':
      return {
        mood: 'listening',
        text: `${data.mood.emoji} ${data.mood.name}. How strong is it?`,
        choices: [
          ...[
            ['♥ A little', 2],
            ['♥♥♥ Some', 3],
            ['♥♥♥♥♥ A lot', 5],
          ].map(([label, intensity]) => ({
            label,
            action: { type: 'checkin', moodId: data.mood.id, intensity, note: data.note },
            data,
          })),
        ],
      };

    case 'after': {
      const weight = moodWeight(data.mood);
      const prompt = pickPrompt(weight === 'heavy' ? HEAVY_PROMPTS : LIGHT_PROMPTS);
      const writeChoice = (label) => ({
        label,
        action: { type: 'write', prompt: prompt.key, moodId: data.mood?.id, draft: data.note },
      });
      if (!data.mood) {
        return {
          mood: 'gentle',
          text: vary('after:words', [
            "Got it. Your words are kept with today. Want to keep writing in the study?",
            "I'll hold on to that for you. We can write more in the study, or just rest.",
          ]),
          choices: [writeChoice('Keep writing'), { label: "That's enough for now", go: 'rest' }],
        };
      }
      if (weight === 'light') {
        return {
          mood: 'happy',
          text: vary('after:light', [
            'That makes my day. Want to keep this moment in the study?',
            "Hooray! Let's remember this one. Want to write it down?",
          ]),
          choices: [writeChoice('Write it down'), { label: 'Maybe later', go: 'rest' }],
        };
      }
      if (weight === 'heavy') {
        return {
          mood: 'gentle',
          text: vary('after:heavy', [
            "I'm really glad you told me. You don't have to carry it alone in here.",
            'That sounds hard. Thank you for trusting me with it.',
          ]),
          choices: [
            writeChoice("Let's write a little"),
            { label: 'Just stay with me', go: 'stay' },
            { label: 'Find support', action: { type: 'support' } },
          ],
        };
      }
      return {
        mood: 'gentle',
        text: vary('after:neutral', [
          "Let's go easy, then. Want to put a few words somewhere safe, or just rest?",
          "Thanks for telling me. We can write a little, or simply sit here.",
        ]),
        choices: [writeChoice('Write a little'), { label: 'Just rest', go: 'rest' }],
      };
    }

    case 'rest':
      return {
        text: vary('rest', ["Rest counts too. I'll be right here whenever you want.", 'Okay! The island will be here. So will I.']),
        choices: [{ label: 'Thanks, {companion}', action: { type: 'end' } }],
      };

    case 'stay':
      return {
        mood: 'gentle',
        text: "Okay. Let's just breathe for a moment. In... and out. Whatever you're feeling, it's allowed here.",
        choices: [
          { label: 'Thank you', go: 'rest' },
          { label: 'Find support', action: { type: 'support' } },
        ],
      };

    case 'wander':
      return {
        text: vary('wander', [
          'Take your time! Tap anywhere to walk. Every building holds a piece of your story.',
          "Let's explore. Tap a building and I'll follow you.",
        ]),
        choices: [{ label: 'Okay!', action: { type: 'end' } }],
      };

    case 'place': {
      const lines = PLACE_LINES[arg]?.(ctx) ?? ['Somewhere new!'];
      const go = PLACE_GO[arg];
      return {
        text: vary(`place:${arg}`, lines),
        choices:
          arg === 'home'
            ? [
                { label: "Let's talk", go: 'howAreYou' },
                { label: 'Not now', action: { type: 'end' } },
              ]
            : [go, ...(PLACE_MORE[arg] ?? []), { label: 'Not now', action: { type: 'end' } }],
      };
    }

    case 'idle':
    default:
      return {
        text: vary('idle', ['Tap me anytime you want to talk.', "I'm right here if you need me."]),
        choices: [{ label: 'Talk to {companion}', go: 'howAreYou' }],
      };
  }
}

/** Fill in {name} and {companion}. */
export const fill = (text, ctx) => text.replaceAll('{name}', ctx.name).replaceAll('{companion}', ctx.companionName);

export function timeOfDay(timeZone) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date()));
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

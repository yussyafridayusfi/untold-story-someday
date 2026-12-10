// Words for each achievement (keys come from the API's catalog in apps/api/src/lib/progress.js).
// `line` is what the companion says when it happens; `gift` is what appeared on the island.
export const ACHIEVEMENT_TEXT = {
  first_checkin: { title: 'First hello', line: 'You told me how you feel. That takes a little courage.', gift: 'A lamp now glows in your window.' },
  first_memory: { title: 'First memory', line: 'Your very first memory is safe in the study.', gift: 'The desk lamp in the study is on.' },
  first_week: { title: 'Seven days of stories', line: "You've written on seven different days. Look what grew!", gift: 'The garden beds burst into flowers.' },
  memories_10: { title: 'Ten memories', line: 'Ten memories! The study is filling up.', gift: 'A shelf of keepsakes appeared by the study.' },
  memories_25: { title: 'Twenty-five memories', line: "Twenty-five memories. That's a real story now.", gift: 'A big golden tree took root.' },
  memories_50: { title: 'Fifty memories', line: 'Fifty! The island is buzzing with your stories.', gift: 'Bees moved in. They like it here too.' },
  first_custom_mood: { title: 'A feeling of your own', line: 'You named a feeling in your own words.', gift: 'Fresh paint by the shed.' },
  mood_explorer: { title: 'Colour explorer', line: "You've met five different feelings. All of them belong.", gift: 'Flowers in every colour by the paint shed.' },
  first_letter: { title: 'A letter for someday', line: 'A letter is waiting in the tower for future you.', gift: 'A candle is lit in the tower window.' },
  letter_opened: { title: 'Hello from the past', line: 'You opened a letter from your past self.', gift: 'A memory box by the tower.' },
  welcome_back: { title: 'Welcome back', line: "You came back. I kept the kettle warm the whole time.", gift: 'The old well is drawing fresh water.' },
};

export const QUEST_TEXT = {
  check_mood: { title: 'Say how you feel', hint: 'Talk to your companion' },
  write_memory: { title: 'Write a memory', hint: 'Visit the study' },
  reflect: { title: 'Reflect on today', hint: 'Answer a prompt' },
};

// Reflection prompts. Only the key is stored on an entry (prompt_key), so wording can change freely.
// Keys must match /^[a-z0-9_]{1,40}$/ (the API checks).
export const PROMPTS = [
  { key: 'small_good_thing', text: "What's one small thing that went okay today?" },
  { key: 'keep_moment', text: "What's one moment from today you'd like to keep?" },
  { key: 'body_needed', text: 'What did your body need today?' },
  { key: 'lighter_person', text: 'Who made today a little lighter?' },
  { key: 'let_go', text: "What would you like to let go of tonight?" },
  { key: 'proud_of', text: "What's something you handled better than you think?" },
  { key: 'heavy_thing', text: "What's weighing on you? You can just name it." },
  { key: 'tomorrow_kindness', text: 'What would be a kind thing to do for yourself tomorrow?' },
  { key: 'noticed', text: 'What did you notice today that you usually miss?' },
  { key: 'feeling_where', text: 'Where do you feel this mood in your body?' },
];

export const promptByKey = (key) => PROMPTS.find((p) => p.key === key) ?? null;

// Gentler prompts for heavier days.
export const HEAVY_PROMPTS = ['heavy_thing', 'let_go', 'tomorrow_kindness', 'feeling_where'];
export const LIGHT_PROMPTS = ['small_good_thing', 'keep_moment', 'lighter_person', 'noticed', 'proud_of'];

export function pickPrompt(keys = PROMPTS.map((p) => p.key), avoid) {
  const options = keys.filter((k) => k !== avoid);
  return promptByKey(options[Math.floor(Math.random() * options.length)] ?? keys[0]);
}

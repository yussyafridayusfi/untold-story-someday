import { z } from 'zod';

export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const emailSchema = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

// Kept in step with apps/web/src/features/auth/passwordRules.js, which shows them as a live checklist.
export const PASSWORD_RULES = [
  { test: (p) => p.length >= 10, message: 'Password must be at least 10 characters' },
  { test: (p) => /[a-z]/.test(p), message: 'Password needs a lowercase letter' },
  { test: (p) => /[A-Z]/.test(p), message: 'Password needs an uppercase letter' },
  { test: (p) => /\d/.test(p), message: 'Password needs a number' },
  { test: (p) => /[^A-Za-z0-9]/.test(p), message: 'Password needs a symbol' },
  // bcrypt only looks at the first 72 bytes, so longer passwords would be silently truncated.
  { test: (p) => Buffer.byteLength(p, 'utf8') <= 72, message: 'Password must be at most 72 bytes' },
];

export const newPasswordSchema = z.string({ error: 'Password is required' }).superRefine((p, ctx) => {
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(p)) ctx.addIssue({ code: 'custom', message: rule.message });
  }
});

// Kept in step with apps/web/src/features/auth/usernameRules.js.
export const usernameSchema = z
  .string({ error: 'Username is required' })
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(20, 'Username must be at most 20 characters')
  .regex(/^[a-z0-9._]+$/, 'Use only letters, numbers, dots and underscores')
  .regex(/^[a-z0-9]/, 'Start with a letter or number')
  .refine((u) => !u.includes('@'), 'A username can’t contain @');

export const displayNameSchema = z
  .string({ error: 'Display name is required' })
  .trim()
  .min(1, 'Display name is required')
  .max(60, 'Display name must be at most 60 characters');

// Kept in step with apps/web/src/features/profile/personas.js.
export const PERSONA_KEYS = ['sprout', 'ember', 'tide', 'plum', 'moss', 'dusk', 'honey', 'frost'];

// Shelves of voicemail chests. Kept in step with apps/web/src/features/calls/categories.js; the owner
// will send the real list, and until then everything sits on one shelf.
export const VOICEMAIL_CATEGORIES = ['general'];
export const voicemailCategorySchema = z.enum(VOICEMAIL_CATEGORIES, { error: 'Pick one of the categories' });
export const personaSchema = z.enum(PERSONA_KEYS, { error: 'Pick one of the characters' });

// An empty bio clears it.
export const bioSchema = z
  .string()
  .trim()
  .max(280, 'Keep it to 280 characters')
  .nullable()
  .transform((value) => value || null);

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isValidTimeZone, 'Unknown time zone');

export const uuidParam = z.object({ id: z.uuid('Invalid id') });

/** A calendar date as YYYY-MM-DD that actually exists (rejects 2026-02-30). */
export const dateSchema = z
  .string({ error: 'Date is required' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return y >= 1900 && y <= 2100 && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, 'Enter a real date');

export const hexColorSchema = z
  .string({ error: 'Color is required' })
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Use a color like #3E6B5C')
  .transform((value) => value.toUpperCase());

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

// One visible character, so "Happy 😊🎉" can't sneak into the emoji slot. ZWJ sequences count as one.
export const emojiSchema = z
  .string({ error: 'Emoji is required' })
  .trim()
  .min(1, 'Emoji is required')
  .max(32, 'Use a single emoji')
  .refine((value) => [...graphemes.segment(value)].length === 1, 'Use a single emoji');

export const moodNameSchema = z
  .string({ error: 'Name is required' })
  .trim()
  .min(1, 'Name is required')
  .max(40, 'Name must be at most 40 characters');

// Tags are stored lowercased without a leading '#', so "#Work" and "work" are the same tag.
export const tagNameSchema = z
  .string()
  .transform((value) => value.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase())
  .pipe(z.string().min(1, 'Tags cannot be empty').max(30, 'Tags must be at most 30 characters'));

/** Escape LIKE wildcards so a search for "100%" matches the text "100%". */
export const escapeLike = (value) => value.replace(/[\\%_]/g, (ch) => '\\' + ch);

import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const ownerId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const letterStatusEnum = pgEnum('letter_status', ['draft', 'scheduled', 'sending', 'sent', 'failed']);
export const themeEnum = pgEnum('theme', ['system', 'light', 'dark']);
export const accentEnum = pgEnum('accent', ['sage', 'lavender', 'peach', 'sky', 'rose']);
// The island's look, chosen in Settings: Garden (warm paper, round trees) or Forest (deep greens, pines).
export const islandThemeEnum = pgEnum('island_theme', ['garden', 'forest']);
export const companionKindEnum = pgEnum('companion_kind', ['cat', 'fox', 'spirit']);

export const users = pgTable('users', {
  id: id(),
  // Stored lowercased by the API, so the unique constraint is effectively case-insensitive.
  email: text('email').notNull().unique(),
  // Also stored lowercased; people sign in with either this or their email.
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name').notNull(),
  // A few lines about themselves, shown on their island card. Optional.
  bio: text('bio'),
  // Which preset pixel persona they walk the island as (see apps/web/src/features/profile/personas.js).
  persona: text('persona').notNull().default('sprout'),
  // Carried in the session token; bumping it (password change) ends every other session.
  sessionVersion: integer('session_version').notNull().default(0),
  // Null until the link in the welcome email is opened. Unverified accounts still work, with a reminder.
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  // Only a SHA-256 of the emailed token is kept, so a database leak can't verify anyone.
  emailVerifyTokenHash: text('email_verify_token_hash'),
  emailVerifyExpiresAt: timestamp('email_verify_expires_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [check('users_bio_length', sql`char_length(${t.bio}) <= 280`)]);

export const settings = pgTable('settings', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  timezone: text('timezone').notNull().default('UTC'),
  defaultLetterEmail: text('default_letter_email'),
  theme: themeEnum('theme').notNull().default('system'),
  accent: accentEnum('accent').notNull().default('sage'),
  islandTheme: islandThemeEnum('island_theme').notNull().default('garden'),
  // Null until the person has met their companion: the web app shows the welcome story first.
  companionKind: companionKindEnum('companion_kind'),
  companionName: text('companion_name'),
  questsEnabled: boolean('quests_enabled').notNull().default(true),
  celebrationsEnabled: boolean('celebrations_enabled').notNull().default(true),
  companionChatter: boolean('companion_chatter').notNull().default(true),
  // Someone the person trusts, shown on the support sheet. Free text: a name and a number, usually.
  supportContact: text('support_contact'),
});

export const moods = pgTable(
  'moods',
  {
    id: id(),
    userId: ownerId(),
    name: text('name').notNull(),
    emoji: text('emoji').notNull(),
    color: text('color').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    unique('moods_user_id_name_unique').on(t.userId, t.name),
    check('moods_color_hex', sql`${t.color} ~ '^#[0-9A-Fa-f]{6}$'`),
  ],
);

export const journalEntries = pgTable(
  'journal_entries',
  {
    id: id(),
    userId: ownerId(),
    entryDate: date('entry_date', { mode: 'string' }).notNull(),
    title: text('title'),
    content: text('content').notNull(),
    // Moods are never hard-deleted (only archived); SET NULL is a safety net.
    moodId: uuid('mood_id').references(() => moods.id, { onDelete: 'set null' }),
    moodIntensity: smallint('mood_intensity').notNull().default(3),
    energyLevel: smallint('energy_level'),
    // Set when the entry was started from a reflection prompt (the "reflect" quest).
    promptKey: text('prompt_key'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    index('journal_entries_user_id_entry_date_idx').on(t.userId, t.entryDate),
    check('journal_entries_mood_intensity_range', sql`${t.moodIntensity} BETWEEN 1 AND 5`),
    check('journal_entries_energy_level_range', sql`${t.energyLevel} IS NULL OR ${t.energyLevel} BETWEEN 1 AND 5`),
  ],
);

export const tags = pgTable(
  'tags',
  {
    id: id(),
    userId: ownerId(),
    name: text('name').notNull(),
  },
  (t) => [unique('tags_user_id_name_unique').on(t.userId, t.name)],
);

export const entryTags = pgTable(
  'entry_tags',
  {
    entryId: uuid('entry_id')
      .notNull()
      .references(() => journalEntries.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.entryId, t.tagId] }), index('entry_tags_tag_id_idx').on(t.tagId)],
);

export const letters = pgTable(
  'letters',
  {
    id: id(),
    userId: ownerId(),
    subject: text('subject').notNull().default(''),
    body: text('body').notNull().default(''),
    // Nullable so a draft can be saved before it has a recipient; scheduling requires one.
    recipientEmail: text('recipient_email'),
    deliverAt: timestamp('deliver_at', { withTimezone: true }),
    status: letterStatusEnum('status').notNull().default('draft'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    // When the delivery job claimed the letter (status 'sending'), so a run that died mid-send can be
    // told apart from one still working and its letters put back after 15 minutes.
    sendingAt: timestamp('sending_at', { withTimezone: true }),
    // First time the owner opened the letter in the app after it unlocked.
    openedAt: timestamp('opened_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // For the delivery job (lib/letterDelivery.js): "scheduled letters due before now".
    index('letters_status_deliver_at_idx').on(t.status, t.deliverAt),
    // For per-user lists and the calendar.
    index('letters_user_id_deliver_at_idx').on(t.userId, t.deliverAt),
    check('letters_attempts_non_negative', sql`${t.attempts} >= 0`),
  ],
);

// A quick "how are you" without writing an entry. checkin_date is the user's own calendar day.
export const moodCheckins = pgTable(
  'mood_checkins',
  {
    id: id(),
    userId: ownerId(),
    checkinDate: date('checkin_date', { mode: 'string' }).notNull(),
    moodId: uuid('mood_id').references(() => moods.id, { onDelete: 'set null' }),
    intensity: smallint('intensity').notNull().default(3),
    energyLevel: smallint('energy_level'),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [
    index('mood_checkins_user_id_checkin_date_idx').on(t.userId, t.checkinDate),
    check('mood_checkins_intensity_range', sql`${t.intensity} BETWEEN 1 AND 5`),
    check('mood_checkins_energy_level_range', sql`${t.energyLevel} IS NULL OR ${t.energyLevel} BETWEEN 1 AND 5`),
  ],
);

export const QUEST_KEYS = ['check_mood', 'write_memory', 'reflect'];

// One row per quest done on a day. Nothing is stored for quests left undone: they simply reset.
export const questCompletions = pgTable(
  'quest_completions',
  {
    userId: ownerId(),
    questDate: date('quest_date', { mode: 'string' }).notNull(),
    questKey: text('quest_key').notNull(),
    completedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.questDate, t.questKey] }),
    check('quest_completions_key', sql`${t.questKey} IN ('check_mood', 'write_memory', 'reflect')`),
  ],
);

// Earned once, never taken away. seen_at is set after the person has been shown the celebration.
export const achievements = pgTable(
  'achievements',
  {
    userId: ownerId(),
    key: text('key').notNull(),
    earnedAt: createdAt(),
    seenAt: timestamp('seen_at', { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

// "Calls you may need": recordings the person added themselves, as Google Drive files. Only the
// file id is kept; the app builds the play and preview addresses from it. At most 10 per person.
export const userCalls = pgTable(
  'user_calls',
  {
    id: id(),
    userId: ownerId(),
    title: text('title').notNull(),
    callerName: text('caller_name').notNull(),
    driveFileId: text('drive_file_id').notNull(),
    // Which shelf of chests it sits on (VOICEMAIL_CATEGORIES in lib/validators.js). Not a DB enum, so
    // categories can change without a migration.
    category: text('category').notNull().default('general'),
    createdAt: createdAt(),
  },
  (t) => [
    index('user_calls_user_id_idx').on(t.userId),
    check('user_calls_title_length', sql`char_length(${t.title}) BETWEEN 1 AND 60`),
    check('user_calls_caller_name_length', sql`char_length(${t.callerName}) BETWEEN 1 AND 30`),
  ],
);

// Which treasure chests the person has opened. call_key is a ready-made call's key, or user:<id> for
// one of their own. Cleared all at once by "Reset treasures".
export const callOpenings = pgTable(
  'call_openings',
  {
    userId: ownerId(),
    callKey: text('call_key').notNull(),
    openedAt: timestamp('opened_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.callKey] })],
);

// The jar house: little notes to pick at random. Curated notes (no owner) are seeded from
// db/jarNotes.js and everyone can pick them; a person's own notes are only ever picked by them.
export const jarNotes = pgTable(
  'jar_notes',
  {
    id: id(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    // Curated notes only: a stable name, so seeding updates them in place.
    key: text('key').unique(),
    body: text('body').notNull(),
    source: text('source'),
    createdAt: createdAt(),
  },
  (t) => [
    index('jar_notes_user_id_idx').on(t.userId),
    check('jar_notes_body_length', sql`char_length(${t.body}) BETWEEN 1 AND 400`),
    check('jar_notes_source_length', sql`char_length(${t.source}) <= 120`),
    // A note is either curated (a key, no owner) or someone's own (an owner, no key).
    check('jar_notes_curated_or_own', sql`(${t.userId} is null) <> (${t.key} is null)`),
  ],
);

// Relations (for drizzle's relational query API).

export const usersRelations = relations(users, ({ one, many }) => ({
  settings: one(settings),
  moods: many(moods),
  entries: many(journalEntries),
  tags: many(tags),
  letters: many(letters),
}));

export const settingsRelations = relations(settings, ({ one }) => ({
  user: one(users, { fields: [settings.userId], references: [users.id] }),
}));

export const moodsRelations = relations(moods, ({ one, many }) => ({
  user: one(users, { fields: [moods.userId], references: [users.id] }),
  entries: many(journalEntries),
}));

export const journalEntriesRelations = relations(journalEntries, ({ one, many }) => ({
  user: one(users, { fields: [journalEntries.userId], references: [users.id] }),
  mood: one(moods, { fields: [journalEntries.moodId], references: [moods.id] }),
  entryTags: many(entryTags),
}));

export const tagsRelations = relations(tags, ({ one, many }) => ({
  user: one(users, { fields: [tags.userId], references: [users.id] }),
  entryTags: many(entryTags),
}));

export const entryTagsRelations = relations(entryTags, ({ one }) => ({
  entry: one(journalEntries, { fields: [entryTags.entryId], references: [journalEntries.id] }),
  tag: one(tags, { fields: [entryTags.tagId], references: [tags.id] }),
}));

export const lettersRelations = relations(letters, ({ one }) => ({
  user: one(users, { fields: [letters.userId], references: [users.id] }),
}));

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

export const users = pgTable('users', {
  id: id(),
  // Stored lowercased by the API, so the unique constraint is effectively case-insensitive.
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name').notNull(),
  // Carried in the session token; bumping it (password change) ends every other session.
  sessionVersion: integer('session_version').notNull().default(0),
  createdAt: createdAt(),
});

export const settings = pgTable('settings', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  timezone: text('timezone').notNull().default('UTC'),
  defaultLetterEmail: text('default_letter_email'),
  theme: themeEnum('theme').notNull().default('system'),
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
    createdAt: createdAt(),
  },
  (t) => [
    // For the (future) delivery worker: "scheduled letters due before now".
    index('letters_status_deliver_at_idx').on(t.status, t.deliverAt),
    // For per-user lists and the calendar.
    index('letters_user_id_deliver_at_idx').on(t.userId, t.deliverAt),
    check('letters_attempts_non_negative', sql`${t.attempts} >= 0`),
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

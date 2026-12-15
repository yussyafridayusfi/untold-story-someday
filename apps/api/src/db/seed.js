import { moods, settings, users } from './schema.js';

// Seeded for every new account. Order here becomes the initial sort_order.
export const DEFAULT_MOODS = [
  { name: 'Happy', emoji: '😊', color: '#FACC15' },
  { name: 'Sad', emoji: '😢', color: '#3B82F6' },
  { name: 'Anxious', emoji: '😰', color: '#A855F7' },
  { name: 'Calm', emoji: '😌', color: '#06B6D4' },
  { name: 'Angry', emoji: '😠', color: '#EF4444' },
  { name: 'Grateful', emoji: '🙏', color: '#EC4899' },
  { name: 'Tired', emoji: '😴', color: '#94A3B8' },
  { name: 'Excited', emoji: '🤩', color: '#F97316' },
  { name: 'Lonely', emoji: '🥺', color: '#6366F1' },
  { name: 'Motivated', emoji: '💪', color: '#16A34A' },
  { name: 'Overwhelmed', emoji: '😵', color: '#92400E' },
  { name: 'Content', emoji: '🙂', color: '#84CC16' },
];

// The settings the client sees (GET /auth/me, /settings). Shared so the two can't drift apart.
export const publicSettingsColumns = {
  timezone: settings.timezone,
  defaultLetterEmail: settings.defaultLetterEmail,
  theme: settings.theme,
  accent: settings.accent,
  islandTheme: settings.islandTheme,
  companionKind: settings.companionKind,
  companionName: settings.companionName,
  questsEnabled: settings.questsEnabled,
  celebrationsEnabled: settings.celebrationsEnabled,
  companionChatter: settings.companionChatter,
  supportContact: settings.supportContact,
};

// Columns safe to send to the client. Never select password_hash into a response.
export const publicUserColumns = {
  id: users.id,
  email: users.email,
  username: users.username,
  displayName: users.displayName,
  bio: users.bio,
  persona: users.persona,
  emailVerifiedAt: users.emailVerifiedAt,
  createdAt: users.createdAt,
};

/**
 * Create a user plus their settings row and default moods in a single transaction,
 * so an account never exists half-initialised.
 */
export async function createUserWithDefaults(db, { email, username, passwordHash, displayName, timezone = 'UTC' }) {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ email, username, passwordHash, displayName })
      .returning(publicUserColumns);

    await tx.insert(settings).values({
      userId: user.id,
      timezone,
      defaultLetterEmail: email,
    });

    await tx.insert(moods).values(
      DEFAULT_MOODS.map((mood, index) => ({
        ...mood,
        userId: user.id,
        isDefault: true,
        sortOrder: index,
      })),
    );

    return user;
  });
}

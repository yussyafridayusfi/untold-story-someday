// Shelves of voicemail chests on the Voicemails page. Kept in step with VOICEMAIL_CATEGORIES in
// apps/api/src/lib/validators.js (the API refuses a key it doesn't know).
//
// The owner will send the real categories. To add one: add it here and to the API list. Keys are
// stored with each person's own voicemails (user_calls.category), so don't rename one once it's live.
export const VOICEMAIL_CATEGORIES = [{ key: 'general', label: 'For any day', hint: 'Voicemails for whatever today holds.' }];

export const DEFAULT_CATEGORY = VOICEMAIL_CATEGORIES[0].key;

/** The category for a key; anything unknown sits on the first shelf. */
export const categoryOf = (key) => VOICEMAIL_CATEGORIES.find((c) => c.key === key) ?? VOICEMAIL_CATEGORIES[0];

/** Chests grouped into shelves, in category order: ready-made first, then yours. Empty shelves are left out. */
export function shelvesOf(chests, categories = VOICEMAIL_CATEGORIES) {
  const fallback = categories[0];
  return categories
    .map((category) => ({
      category,
      chests: chests.filter((chest) => (categories.some((c) => c.key === chest.category) ? chest.category : fallback.key) === category.key),
    }))
    .filter((shelf) => shelf.chests.length > 0);
}

import { formatEntryDate } from '../../lib/dates.js';

// The paint shed's curated emoji: feelings first, then weather and small things that can stand for one.
export const EMOJI_CHOICES = [
  '😊', '😄', '🥰', '😌', '🙂', '😐', '😕', '😢',
  '😭', '😰', '😟', '😠', '😤', '😴', '🥱', '🤩',
  '🥺', '😵', '🤯', '😶', '🫠', '🙏', '💪', '🤗',
  '✨', '🌱', '🌧️', '☀️', '🌈', '🌙', '🌊', '🔥',
  '🍃', '💗', '🫶', '🤍',
];

// Soft colours that sit well on the light and dark themes. The custom picker covers anything else.
export const SWATCHES = [
  { name: 'Sage', hex: '#8DB596' },
  { name: 'Mint', hex: '#7FC8A9' },
  { name: 'Sky', hex: '#7DB9E8' },
  { name: 'Lavender', hex: '#A99BD8' },
  { name: 'Lilac', hex: '#C9A3D9' },
  { name: 'Rose', hex: '#E89AAE' },
  { name: 'Peach', hex: '#F2A97E' },
  { name: 'Apricot', hex: '#F4C27A' },
  { name: 'Butter', hex: '#EFD76B' },
  { name: 'Sand', hex: '#C8B08A' },
  { name: 'Clay', hex: '#B9846B' },
  { name: 'Stone', hex: '#9AA5B1' },
];

export const NEW_MOOD = { emoji: '🌱', name: '', color: SWATCHES[0].hex };

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const isSingleEmoji = (value) => [...graphemes.segment(value.trim())].length === 1;

/** Client-side mirror of the API rules, so most mistakes show before a round trip. */
export function validateMood({ emoji, name, color }) {
  const errors = {};
  if (!name.trim()) errors.name = ['Give it a name'];
  else if (name.trim().length > 40) errors.name = ['Name must be at most 40 characters'];
  if (!emoji.trim()) errors.emoji = ['Pick an emoji'];
  else if (!isSingleEmoji(emoji)) errors.emoji = ['Use a single emoji'];
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) errors.color = ['Use a colour like #3E6B5C'];
  return errors;
}

/** "Felt 9 times this past month": last30Count covers today and the 29 days before. */
export function feltLine(count) {
  if (!count) return 'Not felt this past month';
  return count === 1 ? 'Felt once this past month' : `Felt ${count} times this past month`;
}

/** "Last felt 3 days ago", from a YYYY-MM-DD day and the user's today. */
export function lastFeltLine(lastUsedAt, today) {
  if (!lastUsedAt) return 'Not felt yet';
  const days = Math.round((Date.parse(today) - Date.parse(lastUsedAt)) / 864e5);
  if (days <= 0) return 'Last felt today';
  if (days === 1) return 'Last felt yesterday';
  if (days <= 30) return `Last felt ${days} days ago`;
  return `Last felt on ${formatEntryDate(lastUsedAt)}`;
}

/** Bar width as a share of the most-felt mood, so the busiest one fills the bar. */
export const usageShare = (count, max) => (max > 0 ? Math.min(count / max, 1) : 0);

/** The ids with `id` moved to `toIndex` (the index it should end up at). */
export function moveId(ids, id, toIndex) {
  const from = ids.indexOf(id);
  if (from === -1) return ids;
  const next = ids.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, id);
  return next;
}

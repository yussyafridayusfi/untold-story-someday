// The island's look: Garden (an island in the sea, round trees, flowers) or Forest (a wooden
// village in a forest valley under mountains, pines, deep greens). It's saved in Settings; this browser also remembers it, so the right look shows
// before the account loads and on the sign-in pages. The colours live in index.css under
// :root[data-island='forest'], and the island map swaps its trees in islandMap.js.

export const THEMES = [
  { key: 'garden', label: 'Garden', hint: 'An island in the sea: warm paper, round trees and flowers.' },
  { key: 'forest', label: 'Forest', hint: 'A village in the woods: mountains, pines, mossy roofs and deep greens.' },
];

const KEYS = new Set(THEMES.map((t) => t.key));
const STORAGE_KEY = 'uss-island-theme';

export function islandThemeOf(value) {
  return KEYS.has(value) ? value : 'garden';
}

export function rememberedIslandTheme() {
  try {
    return islandThemeOf(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'garden'; // storage blocked: fall back to the default look
  }
}

/** Show this look everywhere, and remember it for the next visit. */
export function applyIslandTheme(value) {
  const theme = islandThemeOf(value);
  document.documentElement.dataset.island = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Not remembered; the saved setting still applies once the account loads.
  }
  return theme;
}

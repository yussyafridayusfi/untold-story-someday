import { describe, expect, it } from 'vitest';
import { notesShown } from './useJar.js';

describe('the jar picture', () => {
  it('draws one folded note per note, up to a jar-full', () => {
    expect(notesShown(0)).toBe(0);
    expect(notesShown(5)).toBe(5);
    expect(notesShown(200)).toBe(24);
    expect(notesShown(undefined)).toBe(0);
  });
});

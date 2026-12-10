import { describe, expect, it } from 'vitest';
import { HEAVY_PROMPTS, LIGHT_PROMPTS, PROMPTS, pickPrompt, promptByKey } from './prompts.js';

describe('prompts', () => {
  it('has keys the API accepts, each used once', () => {
    const keys = PROMPTS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^[a-z0-9_]{1,40}$/);
  });

  it('only groups prompts that exist', () => {
    for (const key of [...HEAVY_PROMPTS, ...LIGHT_PROMPTS]) expect(promptByKey(key)).not.toBeNull();
  });

  it('finds nothing for an unknown or missing key', () => {
    expect(promptByKey('not_a_prompt')).toBeNull();
    expect(promptByKey(null)).toBeNull();
  });

  it('"Show another" never repeats the current question', () => {
    for (let i = 0; i < 50; i++) expect(pickPrompt(undefined, 'let_go').key).not.toBe('let_go');
  });

  it('falls back to the only option rather than nothing', () => {
    expect(pickPrompt(['let_go'], 'let_go').key).toBe('let_go');
  });
});

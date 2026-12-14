import { describe, expect, it } from 'vitest';
import { MESSAGES, pickMessage } from './messages.js';

describe('pickMessage', () => {
  const pool = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];

  it('never shows the message just read while there is another', () => {
    expect(pickMessage('a', () => 0, pool).key).toBe('b');
    expect(pickMessage('a', () => 0.99, pool).key).toBe('c');
  });

  it('can return the only message again, and picks from the whole list at first', () => {
    expect(pickMessage('a', () => 0, [{ key: 'a' }]).key).toBe('a');
    expect(pickMessage(null, () => 0.99, pool).key).toBe('c');
  });

  it('has a unique key for every message', () => {
    const keys = MESSAGES.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

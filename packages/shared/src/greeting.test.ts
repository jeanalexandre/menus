import { describe, expect, it } from 'vitest';
import { GREETING_MAX_LENGTH, isValidGreeting } from './index.js';

describe('isValidGreeting', () => {
  it('accepts a short text', () => {
    expect(isValidGreeting('Bonjour')).toBe(true);
  });
  it('rejects a blank text', () => {
    expect(isValidGreeting('   ')).toBe(false);
  });
  it('rejects a text that is too long', () => {
    expect(isValidGreeting('a'.repeat(GREETING_MAX_LENGTH + 1))).toBe(false);
  });
});

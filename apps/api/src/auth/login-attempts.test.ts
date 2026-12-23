import { describe, expect, it } from 'vitest';
import { LoginAttempts } from './login-attempts.js';

const MINUTE = 60_000;

describe('LoginAttempts', () => {
  it('allows attempts until the fifth failure within 15 minutes', () => {
    let now = 0;
    const attempts = new LoginAttempts(() => now);
    for (let i = 0; i < 4; i++) {
      attempts.fail('anna');
      now += MINUTE;
    }
    expect(attempts.retryAfterMs('anna')).toBe(0);
    attempts.fail('anna');
    expect(attempts.retryAfterMs('anna')).toBeGreaterThan(0);
  });

  it('forgets failures older than 15 minutes', () => {
    let now = 0;
    const attempts = new LoginAttempts(() => now);
    for (let i = 0; i < 5; i++) attempts.fail('anna');
    now = 15 * MINUTE;
    expect(attempts.retryAfterMs('anna')).toBe(0);
  });

  it('reports the remaining wait', () => {
    let now = 0;
    const attempts = new LoginAttempts(() => now);
    for (let i = 0; i < 5; i++) attempts.fail('anna');
    now = 5 * MINUTE;
    expect(attempts.retryAfterMs('anna')).toBe(10 * MINUTE);
  });

  it('counts each identifier on its own', () => {
    const attempts = new LoginAttempts(() => 0);
    for (let i = 0; i < 5; i++) attempts.fail('anna');
    expect(attempts.retryAfterMs('paul')).toBe(0);
  });

  it('clears the failures after a success', () => {
    const attempts = new LoginAttempts(() => 0);
    for (let i = 0; i < 4; i++) attempts.fail('anna');
    attempts.reset('anna');
    attempts.fail('anna');
    expect(attempts.retryAfterMs('anna')).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { sessionCookieOptions } from './session-cookie.js';

describe('sessionCookieOptions', () => {
  it('is httpOnly, Secure and SameSite, and lasts 30 days', () => {
    expect(sessionCookieOptions).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 30 * 24 * 3600 * 1000,
      path: '/',
    });
  });
});

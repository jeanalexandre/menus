import type { CookieOptions } from 'express';

export const SESSION_COOKIE = 'session';
export const SESSION_DURATION_MS = 30 * 24 * 3600 * 1000;

/** Persistent cookie (survives closing the browser) that scripts cannot read. */
export const sessionCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
  maxAge: SESSION_DURATION_MS,
};

/** Same attributes without the lifetime, as `clearCookie` requires. */
export const clearCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
};

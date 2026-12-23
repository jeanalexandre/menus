import { describe, expect, it } from 'vitest';
import type { RouteLocationNormalized } from 'vue-router';
import { createAuthGuard } from './guard';
import { sessionState } from '../auth/session';

const to = (meta: object = {}) => ({ meta }) as unknown as RouteLocationNormalized;

describe('auth guard', () => {
  it('sends an anonymous visitor to the login screen', async () => {
    sessionState.authenticated = null;
    const guard = createAuthGuard(async () => 'anonymous');
    expect(await guard(to())).toEqual({ name: 'login' });
  });

  it('lets an authenticated visitor through', async () => {
    sessionState.authenticated = null;
    const guard = createAuthGuard(async () => 'authenticated');
    expect(await guard(to())).toBe(true);
    expect(sessionState.authenticated).toBe(true);
  });

  it('lets the login screen be reached without a session', async () => {
    sessionState.authenticated = null;
    const guard = createAuthGuard(async () => 'anonymous');
    expect(await guard(to({ public: true }))).toBe(true);
  });

  it('does not ask the server again once the session is known', async () => {
    sessionState.authenticated = true;
    let calls = 0;
    const guard = createAuthGuard(async () => {
      calls++;
      return 'anonymous';
    });
    expect(await guard(to())).toBe(true);
    expect(calls).toBe(0);
  });

  it('asks again after a sign-out', async () => {
    sessionState.authenticated = false;
    const guard = createAuthGuard(async () => 'anonymous');
    expect(await guard(to())).toEqual({ name: 'login' });
  });
});

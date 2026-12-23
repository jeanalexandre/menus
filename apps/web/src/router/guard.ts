import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router';
import { fetchSessionStatus, sessionState, type SessionStatus } from '../auth/session';

/** Any page but the login screen needs a session; anonymous visitors go to the login screen. */
export function createAuthGuard(check: () => Promise<SessionStatus> = fetchSessionStatus) {
  return async (to: RouteLocationNormalized): Promise<true | RouteLocationRaw> => {
    if (to.meta.public || sessionState.authenticated) return true;
    const status = await check();
    sessionState.authenticated = status === 'authenticated';
    // Unreachable server: let the shell open; the data calls report their own failure.
    if (status === 'unreachable') return true;
    return status === 'authenticated' ? true : { name: 'login' };
  };
}

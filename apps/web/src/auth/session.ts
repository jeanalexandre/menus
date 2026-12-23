import { reactive } from 'vue';
import { api } from '../api/client';

/** `null` until the server has been asked once. */
export const sessionState = reactive<{ authenticated: boolean | null }>({ authenticated: null });

export type SessionStatus = 'authenticated' | 'anonymous' | 'unreachable';

export async function fetchSessionStatus(): Promise<SessionStatus> {
  try {
    const { response } = await api.GET('/api/auth/session');
    return response.ok ? 'authenticated' : 'anonymous';
  } catch {
    return 'unreachable';
  }
}

export async function signOut(): Promise<void> {
  await api.POST('/api/auth/logout');
  sessionState.authenticated = false;
}

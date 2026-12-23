import { ref } from 'vue';

/** True while a form holds input the user has not saved yet: an automatic reload would lose it. */
export const unsavedInput = ref(false);

const KEY = 'menus:chunk-reload';
const RETRY_AFTER_MS = 60_000;

const MESSAGES = [
  'Failed to fetch dynamically imported module', // Chrome, Edge
  'error loading dynamically imported module', // Firefox
  'Importing a module script failed', // Safari
];

/** A screen file that no longer exists on the server (the app was updated since this page loaded). */
export function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && MESSAGES.some((m) => error.message.includes(m));
}

interface Options {
  reload: (path: string) => void;
  isDirty: () => boolean;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  now: () => number;
}

/** Reloads the page on the requested address, once per minute at most, never over unsaved input. */
export function createChunkErrorHandler({ reload, isDirty, storage, now }: Options) {
  return (error: unknown, to: { fullPath: string }): void => {
    if (!isChunkLoadError(error) || isDirty()) return;
    const last = Number(storage.getItem(KEY));
    if (last && now() - last < RETRY_AFTER_MS) return;
    storage.setItem(KEY, String(now()));
    reload(to.fullPath);
  };
}

export const onNavigationError = createChunkErrorHandler({
  reload: (path) => window.location.assign(path),
  isDirty: () => unsavedInput.value,
  storage: window.sessionStorage,
  now: Date.now,
});

import { describe, expect, it, vi } from 'vitest';
import { createChunkErrorHandler, isChunkLoadError } from './reload';

function setup(options: { dirty?: boolean; now?: number } = {}) {
  const store = new Map<string, string>();
  const reload = vi.fn();
  const handler = createChunkErrorHandler({
    reload,
    isDirty: () => options.dirty ?? false,
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    now: () => options.now ?? 1_000_000,
  });
  return { handler, reload, store };
}

const chunkError = new TypeError(
  'Failed to fetch dynamically imported module: /assets/MenuWeek-abc.js',
);
const to = { fullPath: '/menu' };

describe('isChunkLoadError', () => {
  it('recognises the browsers messages for a missing screen file', () => {
    expect(isChunkLoadError(chunkError)).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
  });

  it('ignores other errors', () => {
    expect(isChunkLoadError(new Error('boom'))).toBe(false);
    expect(isChunkLoadError('text')).toBe(false);
  });
});

describe('chunk error handler', () => {
  it('reloads the page on the requested address when a screen file is missing', () => {
    const { handler, reload } = setup();
    handler(chunkError, to);
    expect(reload).toHaveBeenCalledWith('/menu');
  });

  it('does not reload for another error', () => {
    const { handler, reload } = setup();
    handler(new Error('boom'), to);
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reload twice in a row: no reload loop', () => {
    const { handler, reload } = setup();
    handler(chunkError, to);
    handler(chunkError, to);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads again once the previous attempt is old', () => {
    const { handler, reload, store } = setup({ now: 1_000_000 });
    store.set('menus:chunk-reload', String(1_000_000 - 120_000));
    handler(chunkError, to);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('keeps an unsaved input: no automatic reload', () => {
    const { handler, reload } = setup({ dirty: true });
    handler(chunkError, to);
    expect(reload).not.toHaveBeenCalled();
  });
});

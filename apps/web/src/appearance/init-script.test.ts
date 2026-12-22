import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY } from './appearance';

// public/appearance-init.js runs in <head> before first paint (a classic script:
// the API's CSP forbids inline scripts).
const script = readFileSync(join(import.meta.dirname, '../../public/appearance-init.js'), 'utf8');
const run = () => new Function(script)();

describe('appearance-init.js', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-accent');
  });

  it('applies the stored choice to the root element', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'light', accent: 'orange' }));
    run();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.dataset.accent).toBe('orange');
  });

  it('applies the defaults when nothing valid is stored', () => {
    localStorage.setItem(STORAGE_KEY, '{"theme":"x","accent":"y"}');
    run();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.documentElement.dataset.accent).toBe('green');
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import {
  ACCENTS,
  DEFAULT_APPEARANCE,
  STORAGE_KEY,
  applyAppearance,
  readAppearance,
  setAccent,
  setTheme,
  appearance,
} from './appearance';

describe('appearance', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-accent');
  });

  it('defaults to the system theme and the green accent', () => {
    expect(DEFAULT_APPEARANCE).toEqual({ theme: 'system', accent: 'green' });
    expect(readAppearance(localStorage)).toEqual(DEFAULT_APPEARANCE);
  });

  it('offers the six named accents', () => {
    expect(ACCENTS.map((a) => a.label)).toEqual([
      'Vert',
      'Bleu',
      'Violet',
      'Rose',
      'Orange',
      'Turquoise',
    ]);
    expect(ACCENTS.map((a) => a.value)).toEqual([
      'green',
      'blue',
      'violet',
      'pink',
      'orange',
      'teal',
    ]);
  });

  it('falls back to the defaults on corrupt or unknown stored values', () => {
    localStorage.setItem(STORAGE_KEY, '{nope');
    expect(readAppearance(localStorage)).toEqual(DEFAULT_APPEARANCE);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'neon', accent: 'blue' }));
    expect(readAppearance(localStorage)).toEqual({ theme: 'system', accent: 'blue' });
  });

  it('applies the choice to the document root; system leaves the theme to the browser', () => {
    const root = document.documentElement;
    applyAppearance(root, { theme: 'dark', accent: 'pink' });
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.accent).toBe('pink');
    applyAppearance(root, { theme: 'system', accent: 'green' });
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.dataset.accent).toBe('green');
  });

  it('applies at once and keeps the choice on the device', () => {
    setTheme('light');
    setAccent('teal');
    expect(appearance.value).toEqual({ theme: 'light', accent: 'teal' });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.dataset.accent).toBe('teal');
    expect(readAppearance(localStorage)).toEqual({ theme: 'light', accent: 'teal' });
  });
});

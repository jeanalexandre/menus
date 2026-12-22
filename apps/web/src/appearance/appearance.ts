import { ref } from 'vue';

export type Theme = 'system' | 'dark' | 'light';
export type Accent = 'green' | 'blue' | 'violet' | 'pink' | 'orange' | 'teal';
export interface Appearance {
  theme: Theme;
  accent: Accent;
}

// Same key and values as public/appearance-init.js, which applies them before first paint.
export const STORAGE_KEY = 'menus.appearance';
export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', accent: 'green' };

export const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Système' },
  { value: 'dark', label: 'Sombre' },
  { value: 'light', label: 'Clair' },
];

export const ACCENTS: { value: Accent; label: string }[] = [
  { value: 'green', label: 'Vert' },
  { value: 'blue', label: 'Bleu' },
  { value: 'violet', label: 'Violet' },
  { value: 'pink', label: 'Rose' },
  { value: 'orange', label: 'Orange' },
  { value: 'teal', label: 'Turquoise' },
];

export function readAppearance(storage: Pick<Storage, 'getItem'>): Appearance {
  try {
    const stored = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}') as Partial<Appearance>;
    return {
      theme: THEMES.some((t) => t.value === stored.theme)
        ? (stored.theme as Theme)
        : DEFAULT_APPEARANCE.theme,
      accent: ACCENTS.some((a) => a.value === stored.accent)
        ? (stored.accent as Accent)
        : DEFAULT_APPEARANCE.accent,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

/** `system` sets no `data-theme`: the browser's `color-scheme` follows the OS, live. */
export function applyAppearance(root: HTMLElement, { theme, accent }: Appearance): void {
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.dataset.theme = theme;
  root.dataset.accent = accent;
}

export const appearance = ref<Appearance>(readAppearance(localStorage));

function update(change: Partial<Appearance>): void {
  appearance.value = { ...appearance.value, ...change };
  applyAppearance(document.documentElement, appearance.value);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance.value));
  } catch {
    // Storage refused (private mode, quota): the choice still applies until the page closes.
  }
}

export const setTheme = (theme: Theme): void => update({ theme });
export const setAccent = (accent: Accent): void => update({ accent });

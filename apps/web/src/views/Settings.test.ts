import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setAccent, setTheme } from '../appearance/appearance';
import Settings from './Settings.vue';

describe('Settings', () => {
  beforeEach(() => {
    localStorage.clear();
    setTheme('system');
    setAccent('green');
  });

  it('offers the three themes and the six accents as radio groups', () => {
    const wrapper = mount(Settings);
    const theme = wrapper.get('[role="radiogroup"][aria-label="Thème"]');
    expect(theme.findAll('label').map((l) => l.text())).toEqual(['Système', 'Sombre', 'Clair']);
    const accent = wrapper.get('[role="radiogroup"][aria-label="Accent"]');
    expect(accent.findAll('label').map((l) => l.text())).toEqual([
      'Vert',
      'Bleu',
      'Violet',
      'Rose',
      'Orange',
      'Turquoise',
    ]);
  });

  it('selects the defaults: system and green', () => {
    const wrapper = mount(Settings);
    const checked = wrapper.findAll<HTMLInputElement>('input:checked').map((i) => i.element.value);
    expect(checked).toEqual(['system', 'green']);
  });

  it('applies a choice at once and stores it locally', async () => {
    const wrapper = mount(Settings);
    await wrapper.get('input[value="dark"]').setValue(true);
    await wrapper.get('input[value="violet"]').setValue(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.accent).toBe('violet');
    expect(JSON.parse(localStorage.getItem('menus.appearance') ?? '')).toEqual({
      theme: 'dark',
      accent: 'violet',
    });
  });

  it('never sends the choice to the server', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(Settings);
    await wrapper.get('input[value="light"]').setValue(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('marks the selected options with a check, not only a colour', async () => {
    const wrapper = mount(Settings);
    await wrapper.get('input[value="blue"]').setValue(true);
    const selected = wrapper.findAll('[data-selected="true"]');
    expect(selected.map((s) => s.text())).toEqual(['Système', 'Bleu']);
    for (const option of selected) expect(option.find('svg').exists()).toBe(true);
  });
});

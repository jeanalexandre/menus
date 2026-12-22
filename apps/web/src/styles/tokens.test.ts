import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const srcDir = join(import.meta.dirname, '..');
const tokensFile = join(srcDir, 'styles', 'tokens.css');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (relative(srcDir, path).startsWith(join('api', 'generated'))) return [];
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(vue|css|ts)$/.test(name) && !name.endsWith('.test.ts') && path !== tokensFile
      ? [path]
      : [];
  });
}

describe('design tokens', () => {
  const tokens = readFileSync(tokensFile, 'utf8');

  it('defines the Ardoise tokens in the dark and light themes', () => {
    expect(tokens).toMatch(/light-dark\(/);
    expect(tokens).toMatch(/\[data-theme='dark'\]/);
    expect(tokens).toMatch(/\[data-theme='light'\]/);
    for (const [name, dark, light] of [
      ['surface', '#161A1D', '#F4F6F5'],
      ['surface-raised', '#20262B', '#FFFFFF'],
      ['ink', '#F2F4F3', '#161A1D'],
      ['border-strong', '#7C8890', '#6B7780'],
      ['brand', '#C8F560', '#3F6B00'],
    ]) {
      expect(tokens.toLowerCase(), name).toContain(dark.toLowerCase());
      expect(tokens.toLowerCase(), name).toContain(light.toLowerCase());
    }
  });

  it('gives each accent its dark and light values for brand and brand-text only', () => {
    const accents = [
      ['green', '#C8F560', '#3F6B00'],
      ['blue', '#7CC4FF', '#1257B8'],
      ['violet', '#C3A6FF', '#6B3FD4'],
      ['pink', '#FF9EC7', '#B4236B'],
      ['orange', '#FFB067', '#A84300'],
      ['teal', '#5EE0D0', '#00695F'],
    ];
    for (const [name, dark, light] of accents) {
      const block =
        tokens.match(new RegExp(`\\[data-accent='${name}'\\]\\s*\\{([^}]*)\\}`))?.[1] ?? '';
      expect(block, name).toContain(`light-dark(${light.toLowerCase()}, ${dark.toLowerCase()})`);
      expect(block.match(/--[\w-]+(?=:)/g), name).toEqual(['--brand', '--brand-text']);
    }
  });

  it('keeps colours, radii and spacing out of the other source files', () => {
    const offenders = sourceFiles(srcDir).filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|border-radius:\s*\d|rounded-\[|\b(?:p|m|gap)[xy]?-\[/.test(
        text,
      );
    });
    expect(offenders.map((file) => relative(srcDir, file))).toEqual([]);
  });
});

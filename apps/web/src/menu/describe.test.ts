import { describe, expect, it } from 'vitest';
import { dayHeading, describeViolation, weekLabel } from './describe';

describe('describeViolation', () => {
  it('names a repeated protein with its days', () => {
    expect(describeViolation({ rule: 'protein', value: 'chicken', days: [0, 2] })).toBe(
      'poulet deux fois : lundi, mercredi',
    );
  });
  it('names a repeated starch, and counts beyond two', () => {
    expect(describeViolation({ rule: 'starch', value: 'pasta', days: [0, 1, 4] })).toBe(
      'pâtes trois fois : lundi, mardi, vendredi',
    );
  });
  it('names the minimums', () => {
    expect(describeViolation({ rule: 'quick', have: 1, min: 2 })).toBe(
      'plats rapides : 1 au lieu de 2 au moins',
    );
    expect(describeViolation({ rule: 'freezable', have: 0, min: 2 })).toBe(
      'plats congelables : 0 au lieu de 2 au moins',
    );
  });
  it('names a plat whose meals are too far apart', () => {
    expect(describeViolation({ rule: 'gap', recipe: 'Chili', days: [0, 4] })).toBe(
      'Chili : lundi et vendredi, plus de 2 jours entre les deux repas',
    );
  });
});

describe('dates', () => {
  it('labels a week', () => {
    expect(weekLabel('2026-12-28')).toBe('28 déc. – 3 janv.');
  });
  it('heads a day', () => {
    expect(dayHeading('2026-12-28', 0)).toBe('Lundi 28');
    expect(dayHeading('2026-12-28', 6)).toBe('Dimanche 3');
  });
});

import { describe, expect, it } from 'vitest';
import {
  addWeeks,
  assignParts,
  evaluateMenu,
  isWeekStart,
  proposeMenu,
  rankCandidates,
  slotIndex,
  weekStartOf,
  type MenuDish,
  type MenuMeal,
} from './menu.js';

const dish = (
  id: number,
  protein: MenuDish['protein'],
  starch: MenuDish['starch'],
  flags = '',
) => ({
  id,
  name: `Plat ${id}`,
  protein,
  starch,
  quick: flags.includes('q'),
  freezable: flags.includes('f'),
});

const ALL = Array.from({ length: 14 }, (_, i) => i);
const prefs = { minQuick: 2, minFreezable: 2 };

/** Seeded generator: tests stay deterministic. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function meals(assignment: (MenuDish | null)[]): MenuMeal[] {
  return assignment.map((recipe, index) => ({ index, recipe }));
}

describe('weeks', () => {
  it('finds the Monday of any date', () => {
    expect(weekStartOf('2026-12-23')).toBe('2026-12-21');
    expect(weekStartOf('2026-12-21')).toBe('2026-12-21');
    expect(weekStartOf('2026-12-27')).toBe('2026-12-21');
  });
  it('moves by weeks across year ends', () => {
    expect(addWeeks('2026-12-28', 1)).toBe('2027-01-04');
    expect(addWeeks('2026-12-28', -1)).toBe('2026-12-21');
  });
  it('accepts only real Mondays', () => {
    expect(isWeekStart('2026-12-21')).toBe(true);
    expect(isWeekStart('2026-12-22')).toBe(false);
    expect(isWeekStart('2026-02-30')).toBe(false);
    expect(isWeekStart('nope')).toBe(false);
  });
  it('numbers the slots day by day, lunch then dinner', () => {
    expect(slotIndex(0, 'lunch')).toBe(0);
    expect(slotIndex(0, 'dinner')).toBe(1);
    expect(slotIndex(6, 'dinner')).toBe(13);
  });
});

describe('evaluateMenu', () => {
  const chicken = dish(1, 'chicken', 'rice', 'qf');
  const fish = dish(2, 'fish', 'potatoes', 'qf');
  const beef = dish(3, 'beef', 'pasta');

  it('counts plats, quick and freezable ones, and finds no violation', () => {
    // chicken Mon dinner + Tue lunch; fish Wed lunch + Wed dinner
    const a = meals([null, chicken, chicken, null, fish, fish]);
    const report = evaluateMenu(a, prefs);
    expect(report).toMatchObject({ plats: 2, quick: 2, freezable: 2, violations: [] });
  });

  it('counts two meals of the same recipe as one plat', () => {
    const report = evaluateMenu(meals([chicken, chicken]), { minQuick: 0, minFreezable: 0 });
    expect(report.plats).toBe(1);
    expect(report.violations).toEqual([]);
  });

  it('names a protein served twice, with the first day of each plat', () => {
    const other = dish(4, 'chicken', 'pasta');
    // chicken Mon (0,1→ Mon lunch, Mon dinner), other chicken Wed (4,5)
    const report = evaluateMenu(meals([chicken, chicken, null, null, other, other]), {
      minQuick: 0,
      minFreezable: 0,
    });
    expect(report.violations).toContainEqual({ rule: 'protein', value: 'chicken', days: [0, 2] });
  });

  it('names a starch served twice', () => {
    const other = dish(4, 'beef', 'rice');
    const report = evaluateMenu(meals([chicken, chicken, null, null, other, other]), {
      minQuick: 0,
      minFreezable: 0,
    });
    expect(report.violations).toContainEqual({ rule: 'starch', value: 'rice', days: [0, 2] });
  });

  it('lets vegetarian and no-starch plats repeat', () => {
    const a = dish(5, 'vegetarian', 'none');
    const b = dish(6, 'vegetarian', 'none');
    const report = evaluateMenu(meals([a, a, b, b]), { minQuick: 0, minFreezable: 0 });
    expect(report.violations).toEqual([]);
  });

  it('treats a recipe used on four meals as two plats', () => {
    const report = evaluateMenu(meals([beef, beef, beef, beef]), { minQuick: 0, minFreezable: 0 });
    expect(report.plats).toBe(2);
    expect(report.violations).toContainEqual({ rule: 'protein', value: 'beef', days: [0, 1] });
  });

  it('flags the minimums that are not reached', () => {
    const report = evaluateMenu(meals([beef, beef]), prefs);
    expect(report.violations).toContainEqual({ rule: 'quick', have: 0, min: 2 });
    expect(report.violations).toContainEqual({ rule: 'freezable', have: 0, min: 2 });
  });

  it('flags the two meals of a plat that are more than two days apart', () => {
    const rows = meals(Array.from({ length: 14 }, () => null));
    rows[slotIndex(0, 'dinner')].recipe = beef;
    rows[slotIndex(4, 'lunch')].recipe = beef;
    const report = evaluateMenu(rows, { minQuick: 0, minFreezable: 0 });
    expect(report.violations).toContainEqual({ rule: 'gap', recipe: 'Plat 3', days: [0, 4] });
  });

  it('ignores empty slots', () => {
    expect(evaluateMenu(meals([null, null]), prefs).plats).toBe(0);
  });
});

describe('proposeMenu', () => {
  const book: MenuDish[] = [
    dish(1, 'chicken', 'rice', 'qf'),
    dish(2, 'fish', 'potatoes', 'q'),
    dish(3, 'beef', 'pasta', 'f'),
    dish(4, 'pork', 'semolina-wheat', 'f'),
    dish(5, 'lamb', 'legumes'),
    dish(6, 'eggs', 'bread-dough', 'q'),
    dish(7, 'vegetarian', 'none', 'qf'),
    dish(8, 'seafood', 'rice', 'q'),
    dish(9, 'other-poultry', 'pasta'),
  ];

  const assignedTo = (result: ReturnType<typeof proposeMenu>) =>
    result.slots.map((s) => (s ? s.recipe.id : null));

  it('fills every active slot with each plat on two slots at most two days apart', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const result = proposeMenu({ active: ALL, dishes: book, prefs, random: seeded(seed) });
      expect(result.slots.every((s) => s !== null)).toBe(true);
      const byRecipe = new Map<number, number[]>();
      result.slots.forEach((s, i) => {
        byRecipe.set(s!.recipe.id, [...(byRecipe.get(s!.recipe.id) ?? []), i]);
      });
      for (const slots of byRecipe.values()) {
        expect(slots).toHaveLength(2);
        expect(Math.floor(slots[1] / 2) - Math.floor(slots[0] / 2)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('marks the two meals of a plat 1/2 and 2/2', () => {
    const result = proposeMenu({ active: ALL, dishes: book, prefs, random: seeded(3) });
    const parts = new Map<number, number[]>();
    result.slots.forEach((s) =>
      parts.set(s!.recipe.id, [...(parts.get(s!.recipe.id) ?? []), s!.part!]),
    );
    for (const p of parts.values()) expect(p).toEqual([1, 2]);
  });

  it('leaves inactive slots empty and gives one single meal when the count is odd', () => {
    const active = ALL.filter((i) => i !== 13);
    const result = proposeMenu({ active, dishes: book, prefs, random: seeded(5) });
    expect(result.slots[13]).toBeNull();
    const counts = new Map<number, number>();
    result.slots.forEach((s) => s && counts.set(s.recipe.id, (counts.get(s.recipe.id) ?? 0) + 1));
    const sizes = [...counts.values()].sort();
    expect(sizes.filter((n) => n === 1)).toHaveLength(1);
    expect(sizes.filter((n) => n === 2)).toHaveLength(6);
    const single = result.slots.find((s) => s && counts.get(s.recipe.id) === 1)!;
    expect(single.part).toBeNull();
  });

  it('respects every rule when the book allows it', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const result = proposeMenu({ active: ALL, dishes: book, prefs, random: seeded(seed) });
      const report = evaluateMenu(
        result.slots.map((s, index) => ({ index, recipe: s?.recipe ?? null })),
        prefs,
      );
      expect(report.violations).toEqual([]);
      expect(report.plats).toBe(7);
    }
  });

  it('still fills the week with the fewest violations when the book cannot comply', () => {
    const poor = [dish(1, 'chicken', 'rice'), dish(2, 'chicken', 'rice')];
    const result = proposeMenu({ active: ALL, dishes: poor, prefs, random: seeded(1) });
    expect(result.slots.every((s) => s !== null)).toBe(true);
    const report = evaluateMenu(
      result.slots.map((s, index) => ({ index, recipe: s?.recipe ?? null })),
      prefs,
    );
    expect(report.violations.length).toBeGreaterThan(0);
  });

  it('leaves slots empty only when the book has no dish', () => {
    const result = proposeMenu({ active: ALL, dishes: [], prefs, random: seeded(1) });
    expect(result.slots.every((s) => s === null)).toBe(true);
  });

  it('proposes nothing when no slot is active', () => {
    const result = proposeMenu({ active: [], dishes: book, prefs, random: seeded(1) });
    expect(result.slots.every((s) => s === null)).toBe(true);
  });

  it('pairs slots two days apart even around disabled days', () => {
    // Only Monday lunch and Wednesday dinner are active.
    const active = [slotIndex(0, 'lunch'), slotIndex(2, 'dinner')];
    const result = proposeMenu({ active, dishes: book, prefs, random: seeded(2) });
    expect(result.slots[0]!.recipe.id).toBe(result.slots[5]!.recipe.id);
  });

  it('differs from the previous proposal when the book offers a choice', () => {
    let previous: (number | null)[] | undefined;
    for (let seed = 1; seed <= 20; seed++) {
      const result = proposeMenu({
        active: ALL,
        dishes: book,
        prefs,
        random: seeded(7), // same random stream each time: only `previous` can make it differ
        previous,
      });
      if (previous) expect(assignedTo(result)).not.toEqual(previous);
      previous = assignedTo(result);
    }
  });
});

describe('assignParts', () => {
  it('pairs the meals of a recipe in slot order and leaves a lone meal unmarked', () => {
    expect(assignParts([1, 2, 1, null, 2, 1, 1])).toEqual([1, 1, 2, null, 2, 1, 2]);
  });
  it('marks a third meal of a recipe as the first of a new pair', () => {
    expect(assignParts([1, 1, 1])).toEqual([1, 2, null]);
  });
});

describe('rankCandidates', () => {
  const current = meals([
    dish(1, 'chicken', 'rice', 'q'),
    dish(2, 'fish', 'pasta', 'qf'),
    dish(2, 'fish', 'pasta', 'qf'),
    ...Array.from({ length: 11 }, () => null),
  ]);
  const prefsNone = { minQuick: 0, minFreezable: 0 };

  it('puts the candidates that add no violation first, then names what the others break', () => {
    const second = dish(3, 'fish', 'none');
    const third = dish(4, 'beef', 'none');
    const ranked = rankCandidates(current, prefsNone, 0, [second, third]);
    expect(ranked.map((r) => r.recipe.id)).toEqual([4, 3]);
    expect(ranked[0].violations).toEqual([]);
    expect(ranked[1].violations).toEqual([{ rule: 'protein', value: 'fish', days: [0, 0] }]);
  });

  it('does not blame a candidate for a violation the menu already had', () => {
    const ranked = rankCandidates(current, prefs, 0, [dish(4, 'beef', 'none', 'q')]);
    // freezable: 1 of 2 before and after, already unmet
    expect(ranked[0].violations).toEqual([]);
  });

  it('judges a candidate for an empty slot too', () => {
    const ranked = rankCandidates(current, prefsNone, 5, [dish(3, 'fish', 'none')]);
    expect(ranked[0].violations.map((v) => v.rule)).toEqual(['protein']);
  });

  it('keeps the order of the book inside each group', () => {
    const ranked = rankCandidates(current, prefsNone, 0, [
      dish(7, 'beef', 'none'),
      dish(5, 'fish', 'none'),
      dish(6, 'pork', 'none'),
    ]);
    expect(ranked.map((r) => r.recipe.id)).toEqual([7, 6, 5]);
  });
});

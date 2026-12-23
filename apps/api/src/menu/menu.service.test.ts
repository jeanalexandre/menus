import { BadRequestException, NotFoundException } from '@nestjs/common';
import { evaluateMenu } from '@menus/shared';
import { describe, expect, it } from 'vitest';
import type { Household } from '../auth/household.entity.js';
import type { Recipe } from '../recipes/recipe.entity.js';
import type { MenuExtra, MenuSlot } from './menu-slot.entity.js';
import { MenuService } from './menu.service.js';

const WEEK = '2026-12-28';
const NEXT = '2027-01-04';

function recipe(id: number, patch: Partial<Recipe> = {}): Recipe {
  return {
    id,
    householdId: 1,
    name: `Recette ${id}`,
    type: 'dish',
    quick: false,
    freezable: false,
    servings: 4,
    instructions: '',
    protein: null,
    starch: null,
    visibility: 'private',
    hasPhoto: false,
    lines: [],
    ...patch,
  };
}

const book: Recipe[] = [
  recipe(1, { protein: 'chicken', starch: 'rice', quick: true, freezable: true }),
  recipe(2, { protein: 'fish', starch: 'potatoes', quick: true }),
  recipe(3, { protein: 'beef', starch: 'pasta', freezable: true }),
  recipe(4, { protein: 'pork', starch: 'semolina-wheat', freezable: true }),
  recipe(5, { protein: 'lamb', starch: 'legumes' }),
  recipe(6, { protein: 'eggs', starch: 'bread-dough', quick: true }),
  recipe(7, { protein: 'vegetarian', starch: 'none', quick: true, freezable: true }),
  recipe(20, { type: 'pastry', servings: 8, name: 'Brownie' }),
  recipe(21, { type: 'appetizer', servings: 4, name: 'Houmous' }),
  recipe(99, { householdId: 2, protein: 'seafood', starch: 'rice' }),
];

type Where = Record<string, unknown> & { id?: { value: number[] }; weekStart?: unknown };

function matches(item: object, where: Where): boolean {
  const row = item as Record<string, unknown>;
  return Object.entries(where).every(([key, expected]) => {
    const op = expected as { value?: unknown; type?: string } | null;
    if (op && typeof op === 'object' && 'value' in op) {
      if (Array.isArray(op.value)) return (op.value as unknown[]).includes(row[key]);
      return (row[key] as string) >= (op.value as string); // MoreThanOrEqual
    }
    return row[key] === expected;
  });
}

function setup(households: Partial<Household>[] = [{ id: 1, minQuick: 2, minFreezable: 2 }]) {
  const slotRows: MenuSlot[] = [];
  const extraRows: MenuExtra[] = [];
  let nextId = 1;
  const save =
    <T extends { id?: number }>(rows: T[]) =>
    async (input: T | T[]) => {
      for (const row of Array.isArray(input) ? input : [input]) {
        if (!row.id) {
          row.id = nextId++;
          rows.push(row);
        }
      }
      return input;
    };
  const repo = <T extends object>(rows: T[]) => ({
    find: async ({ where }: { where: Where }) => rows.filter((r) => matches(r, where)),
    findBy: async (where: Where) => rows.filter((r) => matches(r, where)),
    findOneBy: async (where: Where) => rows.find((r) => matches(r, where)) ?? null,
    countBy: async (where: Where) => rows.filter((r) => matches(r, where)).length,
    save: save(rows as { id?: number }[]),
    remove: async (row: T) => void rows.splice(rows.indexOf(row), 1),
  });
  const recipes = repo(book);
  const households_ = {
    ...repo(households),
    update: async (id: number, patch: Partial<Household>) => {
      Object.assign(
        households.find((h) => h.id === id)!,
        patch,
      );
    },
  };
  const service = new MenuService(
    repo(slotRows) as never,
    repo(extraRows) as never,
    recipes as never,
    households_ as never,
  );
  return { service, slotRows, extraRows, households };
}

describe('MenuService.getWeek', () => {
  it('shows an untouched week with 14 active, empty slots and default preferences', async () => {
    const { service } = setup();
    const week = await service.getWeek(1, WEEK);
    expect(week.weekStart).toBe(WEEK);
    expect(week.slots).toHaveLength(14);
    expect(week.slots[0]).toEqual({
      day: 0,
      meal: 'lunch',
      active: true,
      recipe: null,
      servings: null,
      part: null,
    });
    expect(week.slots[13]).toMatchObject({ day: 6, meal: 'dinner' });
    expect(week.preferences).toEqual({ minQuick: 2, minFreezable: 2 });
    expect(week.dishCount).toBe(7);
    expect(week.extras).toEqual([]);
  });

  it('refuses a date that is not a Monday', async () => {
    const { service } = setup();
    await expect(service.getWeek(1, '2026-12-29')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.getWeek(1, 'next')).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('MenuService.setActive', () => {
  it('turns a slot off and on again, for that week only', async () => {
    const { service } = setup();
    await service.setActive(1, WEEK, 4, 'dinner', false);
    expect((await service.getWeek(1, WEEK)).slots[9].active).toBe(false);
    expect((await service.getWeek(1, NEXT)).slots[9].active).toBe(true);
    await service.setActive(1, WEEK, 4, 'dinner', true);
    expect((await service.getWeek(1, WEEK)).slots[9].active).toBe(true);
  });
});

describe('MenuService.propose', () => {
  it('fills every active slot with dishes planned for 2 servings, and keeps the week', async () => {
    const { service } = setup();
    await service.setActive(1, WEEK, 4, 'dinner', false);
    const week = await service.propose(1, WEEK);
    const filled = week.slots.filter((s) => s.recipe);
    expect(filled).toHaveLength(13);
    expect(week.slots[9]).toMatchObject({ active: false, recipe: null, servings: null });
    expect(filled.every((s) => s.servings === 2)).toBe(true);
    expect(filled.every((s) => book.find((r) => r.id === s.recipe!.id)!.type === 'dish')).toBe(
      true,
    );
    expect(await service.getWeek(1, WEEK)).toEqual(week);
  });

  it('never uses the recipes of another household', async () => {
    const { service } = setup();
    const week = await service.propose(1, WEEK);
    expect(week.slots.some((s) => s.recipe?.id === 99)).toBe(false);
  });

  it('respects the household preferences and the rules when the book allows', async () => {
    const { service } = setup([{ id: 1, minQuick: 3, minFreezable: 4 }]);
    const week = await service.propose(1, WEEK);
    const report = evaluateMenu(
      week.slots.map((s, index) => ({
        index,
        recipe: s.recipe && { ...s.recipe },
      })),
      week.preferences,
    );
    expect(report.violations).toEqual([]);
    expect(report.quick).toBeGreaterThanOrEqual(3);
    expect(report.freezable).toBeGreaterThanOrEqual(4);
  });

  it('proposes again on request: the new menu replaces the old and differs from it', async () => {
    const { service } = setup();
    const first = await service.propose(1, WEEK);
    const second = await service.propose(1, WEEK);
    const ids = (w: typeof first) => w.slots.map((s) => s.recipe?.id ?? null);
    expect(ids(second)).not.toEqual(ids(first));
    expect(await service.getWeek(1, WEEK)).toEqual(second);
  });

  it('leaves the slots empty when the book has no dish', async () => {
    const { service } = setup([{ id: 2, minQuick: 2, minFreezable: 2 }]);
    const week = await service.propose(2, WEEK);
    expect(week.dishCount).toBe(1); // household 2 has one dish: it fills the slots
    const empty = setup([{ id: 3, minQuick: 2, minFreezable: 2 }]);
    const none = await empty.service.propose(3, WEEK);
    expect(none.dishCount).toBe(0);
    expect(none.slots.every((s) => s.recipe === null && s.active)).toBe(true);
  });

  it('fills the slots even when the book cannot satisfy the rules', async () => {
    const { service } = setup([{ id: 2, minQuick: 2, minFreezable: 2 }]);
    const week = await service.propose(2, WEEK);
    expect(week.slots.every((s) => s.recipe?.id === 99)).toBe(true);
  });

  it('shows a slot as empty once its recipe is gone', async () => {
    const { service, slotRows } = setup();
    await service.propose(1, WEEK);
    // The database empties the slot when the recipe is deleted (ON DELETE SET NULL).
    slotRows[0].recipeId = null;
    const week = await service.getWeek(1, WEEK);
    expect(week.slots[0]).toMatchObject({ recipe: null, servings: null, part: null });
  });
});

describe('MenuService extras', () => {
  it('adds a pastry with its servings, and removes it', async () => {
    const { service } = setup();
    const week = await service.addExtra(1, WEEK, 20);
    expect(week.extras).toHaveLength(1);
    expect(week.extras[0]).toMatchObject({ servings: 8, recipe: { id: 20, name: 'Brownie' } });
    expect((await service.getWeek(1, NEXT)).extras).toEqual([]);
    const after = await service.removeExtra(1, WEEK, week.extras[0].id);
    expect(after.extras).toEqual([]);
  });

  it('refuses a dish, an unknown recipe, and a recipe of another household', async () => {
    const { service } = setup();
    await expect(service.addExtra(1, WEEK, 1)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.addExtra(1, WEEK, 404)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.addExtra(1, WEEK, 99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 404 for an extra that is not in this week', async () => {
    const { service } = setup();
    const week = await service.addExtra(1, WEEK, 20);
    await expect(service.removeExtra(1, NEXT, week.extras[0].id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('MenuService preferences', () => {
  it('saves them for the household', async () => {
    const { service, households } = setup();
    expect(await service.setPreferences(1, { minQuick: 1, minFreezable: 3 })).toEqual({
      minQuick: 1,
      minFreezable: 3,
    });
    expect(households[0]).toMatchObject({ minQuick: 1, minFreezable: 3 });
    expect((await service.getWeek(1, NEXT)).preferences).toEqual({ minQuick: 1, minFreezable: 3 });
  });
});

describe('MenuService.menuUses', () => {
  it('counts the meals and extras of the current and later weeks only', async () => {
    const { service, slotRows } = setup();
    await service.propose(1, '2026-12-21'); // past week
    await service.propose(1, WEEK);
    await service.propose(1, NEXT);
    await service.addExtra(1, WEEK, 20);
    const used = (await service.getWeek(1, WEEK)).slots.find((s) => s.recipe)!.recipe!.id;
    const meals = slotRows.filter((s) => s.recipeId === used && s.weekStart >= WEEK).length;
    expect(await service.menuUses(1, used, '2026-12-30')).toEqual({ count: meals });
    expect(await service.menuUses(1, 20, '2026-12-30')).toEqual({ count: 1 });
    expect(await service.menuUses(1, 20, '2027-01-05')).toEqual({ count: 0 });
  });

  it('answers 404 for a recipe of another household', async () => {
    const { service } = setup();
    await expect(service.menuUses(1, 99, '2026-12-30')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('MenuService.setMeal', () => {
  it('puts a dish in one slot and leaves the other meal of the plat alone', async () => {
    const { service } = setup();
    await service.propose(1, WEEK);
    const before = await service.getWeek(1, WEEK);
    const target = before.slots.find((s) => s.part === 2)!;
    const mate = before.slots.find((s) => s.recipe?.id === target.recipe!.id && s.part === 1)!;
    const replacement = [1, 2, 3, 4, 5, 6, 7].find(
      (id) => !before.slots.some((s) => s.recipe?.id === id),
    );
    const week = await service.setMeal(1, WEEK, target.day, target.meal, replacement ?? 7, 3);
    const after = week.slots.find((s) => s.day === target.day && s.meal === target.meal)!;
    expect(after.recipe?.id).toBe(replacement ?? 7);
    expect(after.servings).toBe(3);
    expect(week.slots.find((s) => s.day === mate.day && s.meal === mate.meal)).toEqual(
      expect.objectContaining({ recipe: mate.recipe, servings: mate.servings }),
    );
  });

  it('keeps the parts in line with the pairs after a change', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1);
    let week = await service.setMeal(1, WEEK, 1, 'lunch', 1);
    expect(week.slots.filter((s) => s.part !== null).map((s) => s.part)).toEqual([1, 2]);
    week = await service.setMeal(1, WEEK, 1, 'lunch', 2);
    expect(week.slots.every((s) => s.part === null)).toBe(true);
  });

  it('empties a slot with a null recipe', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1);
    const week = await service.setMeal(1, WEEK, 0, 'lunch', null);
    expect(week.slots[0]).toEqual(
      expect.objectContaining({ active: true, recipe: null, servings: null, part: null }),
    );
  });

  it('changes the servings only, with at least 1', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1, 2);
    const week = await service.setMeal(1, WEEK, 0, 'lunch', 1, 5);
    expect(week.slots[0].servings).toBe(5);
    await expect(service.setMeal(1, WEEK, 0, 'lunch', 1, 0)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('accepts a dish that breaks the rules: a rule never refuses a change', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1);
    await service.setMeal(1, WEEK, 2, 'lunch', 1);
    const week = await service.setMeal(1, WEEK, 4, 'lunch', 1);
    expect(week.slots.filter((s) => s.recipe?.id === 1)).toHaveLength(3);
  });

  it('refuses an inactive slot, a recipe that is not a dish, another household’s recipe', async () => {
    const { service } = setup();
    await service.setActive(1, WEEK, 3, 'dinner', false);
    await expect(service.setMeal(1, WEEK, 3, 'dinner', 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.setMeal(1, WEEK, 0, 'lunch', 20)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.setMeal(1, WEEK, 0, 'lunch', 99)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('MenuService.swap', () => {
  const at = (week: Awaited<ReturnType<MenuService['getWeek']>>, day: number, meal: string) =>
    week.slots.find((s) => s.day === day && s.meal === meal)!;

  it('swaps two meals with their servings and nothing else', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1, 2);
    await service.setMeal(1, WEEK, 1, 'dinner', 2, 4);
    await service.setMeal(1, WEEK, 2, 'lunch', 3, 2);
    const week = await service.swap(1, WEEK, { day: 0, meal: 'lunch' }, { day: 1, meal: 'dinner' });
    expect(at(week, 0, 'lunch')).toEqual(
      expect.objectContaining({ recipe: expect.objectContaining({ id: 2 }), servings: 4 }),
    );
    expect(at(week, 1, 'dinner')).toEqual(
      expect.objectContaining({ recipe: expect.objectContaining({ id: 1 }), servings: 2 }),
    );
    expect(at(week, 2, 'lunch').recipe?.id).toBe(3);
  });

  it('moves a meal onto an empty active slot', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1, 3);
    const week = await service.swap(1, WEEK, { day: 0, meal: 'lunch' }, { day: 4, meal: 'dinner' });
    expect(at(week, 0, 'lunch').recipe).toBeNull();
    expect(at(week, 4, 'dinner')).toEqual(
      expect.objectContaining({ recipe: expect.objectContaining({ id: 1 }), servings: 3 }),
    );
  });

  it('recomputes the parts', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1);
    await service.setMeal(1, WEEK, 1, 'lunch', 1);
    await service.setMeal(1, WEEK, 5, 'lunch', 2);
    const week = await service.swap(1, WEEK, { day: 1, meal: 'lunch' }, { day: 5, meal: 'lunch' });
    expect(at(week, 1, 'lunch').part).toBeNull();
    expect(at(week, 0, 'lunch').part).toBe(1);
    expect(at(week, 5, 'lunch').part).toBe(2);
  });

  it('refuses an inactive slot', async () => {
    const { service } = setup();
    await service.setMeal(1, WEEK, 0, 'lunch', 1);
    await service.setActive(1, WEEK, 3, 'dinner', false);
    await expect(
      service.swap(1, WEEK, { day: 0, meal: 'lunch' }, { day: 3, meal: 'dinner' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

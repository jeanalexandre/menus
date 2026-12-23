import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { MenuExtra, MenuSlot } from '../menu/menu-slot.entity.js';
import type { Ingredient } from '../recipes/ingredient.entity.js';
import type { Recipe, RecipeLine } from '../recipes/recipe.entity.js';
import type { ShoppingCheck } from './shopping-check.entity.js';
import { ShoppingService } from './shopping.service.js';

const WEEK = '2026-12-28';

const ingredient = (id: number, name: string, aisle = 'grocery'): Ingredient => ({
  id,
  name,
  nameKey: name.toLowerCase(),
  aisle,
  hasPhoto: id === 1,
});
const leek = ingredient(1, 'Poireau', 'produce');
const onion = ingredient(2, 'Oignon', 'produce');
const egg = ingredient(3, 'Œuf', 'dairy');

const line = (ing: Ingredient, quantity: number, unit: string): RecipeLine =>
  ({ ingredient: ing, ingredientId: ing.id, quantity, unit }) as RecipeLine;

const recipe = (id: number, name: string, servings: number, lines: RecipeLine[]): Recipe =>
  ({ id, householdId: 1, name, type: 'dish', servings, lines }) as Recipe;

function setup() {
  const book: Recipe[] = [
    recipe(1, 'Soupe', 4, [line(leek, 400, 'g'), line(onion, 2, 'piece')]),
    recipe(2, 'Quiche', 6, [line(leek, 200, 'g'), line(egg, 3, 'piece')]),
    { ...recipe(3, 'Brownie', 8, [line(egg, 4, 'piece')]), type: 'pastry' } as Recipe,
    { ...recipe(9, 'Autre foyer', 4, [line(onion, 9, 'piece')]), householdId: 2 } as Recipe,
  ];
  const slots: MenuSlot[] = [];
  const extras: MenuExtra[] = [];
  const checks: ShoppingCheck[] = [];
  let nextId = 1;
  const matches = (row: object, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      const op = v as { value?: unknown[] } | null;
      if (op && typeof op === 'object' && Array.isArray(op.value)) {
        return op.value.includes((row as Record<string, unknown>)[k]);
      }
      return (row as Record<string, unknown>)[k] === v;
    });
  const repo = <T extends object>(rows: T[]) => ({
    find: async ({ where }: { where: Record<string, unknown> }) =>
      rows.filter((r) => matches(r, where)),
    findBy: async (where: Record<string, unknown>) => rows.filter((r) => matches(r, where)),
    save: async (input: T | T[]) => {
      for (const row of Array.isArray(input) ? input : [input]) {
        const r = row as { id?: number };
        if (!r.id) {
          r.id = nextId++;
          rows.push(row);
        }
      }
      return input;
    },
  });
  const service = new ShoppingService(
    repo(slots) as never,
    repo(extras) as never,
    repo(book) as never,
    repo(checks) as never,
  );
  const meal = (day: number, mealName: 'lunch' | 'dinner', recipeId: number, servings: number) =>
    slots.push({
      id: nextId++,
      householdId: 1,
      weekStart: WEEK,
      day,
      meal: mealName,
      active: true,
      recipeId,
      servings,
      part: null,
    });
  const extra = (recipeId: number, servings: number, household = 1, week = WEEK) =>
    extras.push({ id: nextId++, householdId: household, weekStart: week, recipeId, servings });
  return { service, slots, extras, checks, meal, extra };
}

describe('ShoppingService.getList', () => {
  it('is empty for a week without menu', async () => {
    const { service } = setup();
    expect(await service.getList(1, WEEK)).toEqual({ weekStart: WEEK, items: [] });
  });

  it('refuses a date that is not a Monday', async () => {
    const { service } = setup();
    await expect(service.getList(1, '2026-12-29')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('sums the meals by their servings, and the extras', async () => {
    const { service, meal, extra } = setup();
    meal(0, 'lunch', 1, 2); // soupe for 2: 200 g of leek
    meal(1, 'dinner', 1, 2); // again: 400 g in all
    meal(2, 'dinner', 2, 6); // quiche: 200 g of leek, 3 eggs
    extra(3, 8); // brownie: 4 eggs
    const { items } = await service.getList(1, WEEK);
    const byName = Object.fromEntries(items.map((i) => [i.name, i]));
    expect(byName['Poireau'].amounts).toEqual([{ quantity: 600, unit: 'g' }]);
    expect(byName['Poireau'].recipes).toEqual(['Soupe', 'Quiche']);
    expect(byName['Poireau'].hasPhoto).toBe(true);
    expect(byName['Oignon'].amounts).toEqual([{ quantity: 2, unit: 'piece' }]);
    expect(byName['Œuf'].amounts).toEqual([{ quantity: 7, unit: 'piece' }]);
    expect(items).toHaveLength(3);
  });

  it('follows the menu: a changed slot changes the list', async () => {
    const { service, slots, meal } = setup();
    meal(0, 'lunch', 1, 4);
    expect((await service.getList(1, WEEK)).items.map((i) => i.name)).toEqual([
      'Poireau',
      'Oignon',
    ]);
    slots[0].recipeId = 2;
    slots[0].servings = 6;
    expect((await service.getList(1, WEEK)).items.map((i) => i.name)).toEqual(['Poireau', 'Œuf']);
  });

  it('ignores inactive or empty slots, other weeks and other households', async () => {
    const { service, slots, meal, extra } = setup();
    meal(0, 'lunch', 1, 4);
    slots[0].active = false;
    meal(1, 'lunch', 2, 6);
    slots[1].recipeId = null;
    extra(3, 8, 2);
    extra(3, 8, 1, '2027-01-04');
    expect(await service.getList(1, WEEK)).toEqual({ weekStart: WEEK, items: [] });
  });

  it('starts with nothing checked', async () => {
    const { service, meal } = setup();
    meal(0, 'lunch', 1, 4);
    const [item] = (await service.getList(1, WEEK)).items;
    expect(item).toMatchObject({ inStock: false, taken: false, stockAt: null, takenAt: null });
  });
});

describe('ShoppingService.applyChecks', () => {
  const at = (n: number) => 1_000 + n;

  it('records a check and returns the list', async () => {
    const { service, meal } = setup();
    meal(0, 'lunch', 1, 4);
    const list = await service.applyChecks(1, WEEK, [
      { ingredientId: 1, kind: 'stock', checked: true, at: at(1) },
      { ingredientId: 2, kind: 'taken', checked: true, at: at(2) },
    ]);
    expect(list.items[0]).toMatchObject({ inStock: true, taken: false, stockAt: at(1) });
    expect(list.items[1]).toMatchObject({ inStock: false, taken: true, takenAt: at(2) });
  });

  it('lets the last check win, whatever the order of arrival', async () => {
    const { service, meal } = setup();
    meal(0, 'lunch', 1, 4);
    await service.applyChecks(1, WEEK, [
      { ingredientId: 1, kind: 'taken', checked: true, at: at(5) },
    ]);
    // A device that checked earlier, offline, arrives later.
    const list = await service.applyChecks(1, WEEK, [
      { ingredientId: 1, kind: 'taken', checked: false, at: at(3) },
    ]);
    expect(list.items[0].taken).toBe(true);
    const unchecked = await service.applyChecks(1, WEEK, [
      { ingredientId: 1, kind: 'taken', checked: false, at: at(9) },
    ]);
    expect(unchecked.items[0]).toMatchObject({ taken: false, takenAt: at(9) });
  });

  it('keeps the checks of the ingredients still present after the menu changes', async () => {
    const { service, slots, meal } = setup();
    meal(0, 'lunch', 1, 4); // poireau, oignon
    await service.applyChecks(1, WEEK, [
      { ingredientId: 1, kind: 'stock', checked: true, at: at(1) },
      { ingredientId: 2, kind: 'stock', checked: true, at: at(1) },
    ]);
    slots[0].recipeId = 2; // quiche: poireau, œuf
    const { items } = await service.getList(1, WEEK);
    expect(items.map((i) => [i.name, i.inStock])).toEqual([
      ['Poireau', true],
      ['Œuf', false],
    ]);
  });

  it('ignores a check on an ingredient that is not in the list', async () => {
    const { service, checks, meal } = setup();
    meal(0, 'lunch', 1, 4);
    await service.applyChecks(1, WEEK, [
      { ingredientId: 3, kind: 'taken', checked: true, at: at(1) },
    ]);
    expect(checks).toHaveLength(0);
  });
});

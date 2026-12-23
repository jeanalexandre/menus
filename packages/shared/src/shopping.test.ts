import { describe, expect, it } from 'vitest';
import { buildShoppingItems, mergeAmounts, type ShoppingSource } from './shopping.js';

const line = (
  ingredientId: number,
  quantity: number,
  unit: string,
  name = `Ing ${ingredientId}`,
) => ({
  ingredientId,
  name,
  aisle: 'grocery' as const,
  hasPhoto: false,
  quantity,
  unit: unit as never,
});

describe('mergeAmounts', () => {
  it('adds quantities of the same unit', () => {
    expect(
      mergeAmounts([
        { quantity: 2, unit: 'piece' },
        { quantity: 3, unit: 'piece' },
      ]),
    ).toEqual([{ quantity: 5, unit: 'piece' }]);
  });

  it('adds g and kg, shown in the most readable unit', () => {
    expect(
      mergeAmounts([
        { quantity: 600, unit: 'g' },
        { quantity: 1, unit: 'kg' },
      ]),
    ).toEqual([{ quantity: 1.6, unit: 'kg' }]);
    expect(
      mergeAmounts([
        { quantity: 0.2, unit: 'kg' },
        { quantity: 100, unit: 'g' },
      ]),
    ).toEqual([{ quantity: 300, unit: 'g' }]);
  });

  it('adds ml, cl and l, shown in the most readable unit', () => {
    expect(
      mergeAmounts([
        { quantity: 20, unit: 'cl' },
        { quantity: 1, unit: 'l' },
      ]),
    ).toEqual([{ quantity: 1.2, unit: 'l' }]);
    expect(
      mergeAmounts([
        { quantity: 20, unit: 'cl' },
        { quantity: 200, unit: 'ml' },
      ]),
    ).toEqual([{ quantity: 40, unit: 'cl' }]);
    expect(mergeAmounts([{ quantity: 50, unit: 'ml' }])).toEqual([{ quantity: 50, unit: 'ml' }]);
  });

  it('sets incompatible units side by side, in order of appearance', () => {
    expect(
      mergeAmounts([
        { quantity: 2, unit: 'piece' },
        { quantity: 300, unit: 'g' },
        { quantity: 1, unit: 'piece' },
      ]),
    ).toEqual([
      { quantity: 3, unit: 'piece' },
      { quantity: 300, unit: 'g' },
    ]);
  });
});

describe('buildShoppingItems', () => {
  const soup: ShoppingSource = {
    recipeName: 'Soupe',
    recipeServings: 4,
    servings: 2,
    lines: [line(1, 400, 'g', 'Poireau'), line(2, 2, 'piece', 'Oignon')],
  };
  const quiche: ShoppingSource = {
    recipeName: 'Quiche',
    recipeServings: 6,
    servings: 6,
    lines: [line(1, 200, 'g', 'Poireau'), line(3, 3, 'piece', 'Œuf')],
  };

  it('scales every line to the servings of its meal', () => {
    const [item] = buildShoppingItems([soup]);
    expect(item.amounts).toEqual([{ quantity: 200, unit: 'g' }]);
  });

  it('puts an ingredient on one line and names its recipes once each', () => {
    const items = buildShoppingItems([soup, quiche, soup]);
    const leek = items.find((i) => i.ingredientId === 1)!;
    expect(leek.amounts).toEqual([{ quantity: 600, unit: 'g' }]);
    expect(leek.recipes).toEqual(['Soupe', 'Quiche']);
    expect(items.map((i) => i.ingredientId).sort()).toEqual([1, 2, 3]);
  });

  it('juxtaposes incompatible units of one ingredient', () => {
    const a: ShoppingSource = { ...soup, servings: 4, lines: [line(9, 2, 'piece', 'Tomate')] };
    const b: ShoppingSource = { ...soup, servings: 4, lines: [line(9, 300, 'g', 'Tomate')] };
    expect(buildShoppingItems([a, b])[0].amounts).toEqual([
      { quantity: 2, unit: 'piece' },
      { quantity: 300, unit: 'g' },
    ]);
  });

  it('is empty without sources', () => {
    expect(buildShoppingItems([])).toEqual([]);
  });
});

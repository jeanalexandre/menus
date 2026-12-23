import { scaleQuantity, type Aisle, type Unit } from './recipe.js';

export interface Amount {
  quantity: number;
  unit: Unit;
}

/** One line of a recipe, with what the shopping list needs to know about its ingredient. */
export interface ShoppingSourceLine extends Amount {
  ingredientId: number;
  name: string;
  aisle: Aisle;
  hasPhoto: boolean;
}

/** A meal or an extra of the week: a recipe cooked for `servings`. */
export interface ShoppingSource {
  recipeName: string;
  recipeServings: number;
  servings: number;
  lines: ShoppingSourceLine[];
}

export interface ShoppingItem {
  ingredientId: number;
  name: string;
  aisle: Aisle;
  hasPhoto: boolean;
  /** One amount per family of units; several only when the units cannot be added. */
  amounts: Amount[];
  /** Names of the recipes the ingredient comes from, once each. */
  recipes: string[];
}

const MASS: Partial<Record<Unit, number>> = { g: 1, kg: 1000 };
const VOLUME: Partial<Record<Unit, number>> = { ml: 1, cl: 10, l: 1000 };

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Adds amounts: g with kg, ml with cl and l; any other unit only with itself. */
export function mergeAmounts(amounts: Amount[]): Amount[] {
  const totals = new Map<string, { base: number; unit: Unit }>();
  for (const { quantity, unit } of amounts) {
    const family = MASS[unit] ? 'mass' : VOLUME[unit] ? 'volume' : unit;
    const factor = MASS[unit] ?? VOLUME[unit] ?? 1;
    const total = totals.get(family) ?? { base: 0, unit };
    total.base += quantity * factor;
    totals.set(family, total);
  }
  return [...totals].map(([family, { base, unit }]) => {
    if (family === 'mass') {
      return base >= 1000
        ? { quantity: round(base / 1000), unit: 'kg' }
        : { quantity: round(base), unit: 'g' };
    }
    if (family === 'volume') {
      if (base >= 1000) return { quantity: round(base / 1000), unit: 'l' };
      return base >= 100
        ? { quantity: round(base / 10), unit: 'cl' }
        : { quantity: round(base), unit: 'ml' };
    }
    return { quantity: round(base), unit };
  });
}

/** The shopping list of a week: one item per ingredient, in order of first appearance. */
export function buildShoppingItems(sources: ShoppingSource[]): ShoppingItem[] {
  const items = new Map<number, ShoppingItem>();
  for (const source of sources) {
    for (const line of source.lines) {
      const item = items.get(line.ingredientId) ?? {
        ingredientId: line.ingredientId,
        name: line.name,
        aisle: line.aisle,
        hasPhoto: line.hasPhoto,
        amounts: [],
        recipes: [],
      };
      item.amounts.push({
        quantity: scaleQuantity(line.quantity, source.recipeServings, source.servings),
        unit: line.unit,
      });
      if (!item.recipes.includes(source.recipeName)) item.recipes.push(source.recipeName);
      items.set(line.ingredientId, item);
    }
  }
  return [...items.values()].map((item) => ({ ...item, amounts: mergeAmounts(item.amounts) }));
}

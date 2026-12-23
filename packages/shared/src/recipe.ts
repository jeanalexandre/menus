export const RECIPE_TYPES = ['dish', 'pastry', 'appetizer', 'other'] as const;
export const PROTEINS = [
  'beef',
  'pork',
  'chicken',
  'other-poultry',
  'lamb',
  'fish',
  'seafood',
  'eggs',
  'vegetarian',
] as const;
export const STARCHES = [
  'rice',
  'pasta',
  'potatoes',
  'semolina-wheat',
  'legumes',
  'bread-dough',
  'none',
] as const;
export const AISLES = [
  'produce',
  'butcher',
  'fishmonger',
  'dairy',
  'grocery',
  'bakery',
  'frozen',
  'drinks',
  'other',
] as const;
export const UNITS = [
  'g',
  'kg',
  'ml',
  'cl',
  'l',
  'piece',
  'tablespoon',
  'teaspoon',
  'pinch',
  'slice',
  'can',
  'sachet',
] as const;

export type RecipeType = (typeof RECIPE_TYPES)[number];
export type Protein = (typeof PROTEINS)[number];
export type Starch = (typeof STARCHES)[number];
export type Aisle = (typeof AISLES)[number];
export type Unit = (typeof UNITS)[number];

export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

/** Key that decides whether two ingredient names are the same: no case, no accents, single spaces. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function scaleQuantity(quantity: number, fromServings: number, toServings: number): number {
  return (quantity * toServings) / fromServings;
}

/** Readable amount: steps of 5 from 100, of 1 from 10, of 0.25 below; never zero; decimal comma. */
export function formatQuantity(quantity: number): string {
  const step = quantity >= 100 ? 5 : quantity >= 10 ? 1 : 0.25;
  const rounded = Math.max(step, Math.round(quantity / step) * step);
  return String(rounded).replace('.', ',');
}

export interface RecipeLineDraft {
  ingredientId: number | null;
  quantity: number | null;
  unit: string | null;
}

export interface RecipeDraft {
  name: string;
  type: RecipeType;
  quick: boolean;
  freezable: boolean;
  servings: number;
  instructions: string;
  protein: Protein | null;
  starch: Starch | null;
  lines: RecipeLineDraft[];
}

/** Field errors by key (`name`, `protein`, `lines`, `lines.<i>.quantity`…); empty when valid. */
export function validateRecipeDraft(draft: RecipeDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (draft.name.trim() === '') errors.name = 'Saisissez le nom de la recette.';
  if (!Number.isInteger(draft.servings) || draft.servings < 1) {
    errors.servings = 'Saisissez un nombre de parts entier, au moins 1.';
  }
  if (draft.type === 'dish') {
    if (!draft.protein || !(PROTEINS as readonly string[]).includes(draft.protein)) {
      errors.protein = 'Choisissez la protéine principale.';
    }
    if (!draft.starch || !(STARCHES as readonly string[]).includes(draft.starch)) {
      errors.starch = 'Choisissez le féculent principal.';
    }
  }
  if (draft.lines.length === 0) errors.lines = 'Ajoutez au moins un ingrédient.';
  draft.lines.forEach((line, i) => {
    if (line.ingredientId === null) errors[`lines.${i}.ingredient`] = 'Choisissez un ingrédient.';
    if (line.quantity === null || !(line.quantity > 0)) {
      errors[`lines.${i}.quantity`] = 'Saisissez une quantité supérieure à 0.';
    }
    if (!line.unit || !(UNITS as readonly string[]).includes(line.unit)) {
      errors[`lines.${i}.unit`] = 'Choisissez une unité.';
    }
  });
  return errors;
}

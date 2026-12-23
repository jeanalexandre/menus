import { describe, expect, it } from 'vitest';
import {
  AISLES,
  PROTEINS,
  RECIPE_TYPES,
  STARCHES,
  UNITS,
  formatQuantity,
  normalizeName,
  scaleQuantity,
  validateRecipeDraft,
  type RecipeDraft,
} from './index.js';

const valid: RecipeDraft = {
  name: 'Poulet rôti',
  type: 'dish',
  quick: false,
  freezable: false,
  servings: 4,
  instructions: 'Enfournez.',
  protein: 'chicken',
  starch: 'potatoes',
  lines: [{ ingredientId: 1, quantity: 1.5, unit: 'kg' }],
};

describe('fixed lists', () => {
  it('has the values of the brief', () => {
    expect(RECIPE_TYPES).toEqual(['dish', 'pastry', 'appetizer', 'other']);
    expect(PROTEINS).toHaveLength(9);
    expect(STARCHES).toHaveLength(7);
    expect(AISLES).toHaveLength(9);
    expect(UNITS).toHaveLength(12);
  });
});

describe('normalizeName', () => {
  it('ignores case, accents and surrounding or repeated spaces', () => {
    expect(normalizeName('  Crème  Fraîche ')).toBe('creme fraiche');
    expect(normalizeName('CREME fraiche')).toBe(normalizeName('crème fraîche'));
  });
});

describe('scaleQuantity', () => {
  it('scales proportionally to the servings', () => {
    expect(scaleQuantity(200, 4, 6)).toBe(300);
    expect(scaleQuantity(1, 4, 2)).toBe(0.5);
  });
});

describe('formatQuantity', () => {
  it('rounds to a readable value with a decimal comma', () => {
    expect(formatQuantity(312.5)).toBe('315');
    expect(formatQuantity(1234)).toBe('1235');
    expect(formatQuantity(12.4)).toBe('12');
    expect(formatQuantity(1.3)).toBe('1,25');
    expect(formatQuantity(1.5)).toBe('1,5');
    expect(formatQuantity(0.33)).toBe('0,25');
    expect(formatQuantity(0.01)).toBe('0,25');
    expect(formatQuantity(2)).toBe('2');
  });
});

describe('validateRecipeDraft', () => {
  it('accepts a complete dish', () => {
    expect(validateRecipeDraft(valid)).toEqual({});
  });
  it('requires a name', () => {
    expect(validateRecipeDraft({ ...valid, name: '  ' })).toHaveProperty('name');
  });
  it('requires protein and starch for a dish only', () => {
    const errors = validateRecipeDraft({ ...valid, protein: null, starch: null });
    expect(errors).toHaveProperty('protein');
    expect(errors).toHaveProperty('starch');
    expect(validateRecipeDraft({ ...valid, type: 'pastry', protein: null, starch: null })).toEqual(
      {},
    );
  });
  it('requires at least one ingredient line', () => {
    expect(validateRecipeDraft({ ...valid, lines: [] })).toHaveProperty('lines');
  });
  it('requires a positive quantity, an ingredient and a listed unit on each line', () => {
    const errors = validateRecipeDraft({
      ...valid,
      lines: [
        { ingredientId: 1, quantity: 0, unit: 'g' },
        { ingredientId: null, quantity: 1, unit: 'g' },
        { ingredientId: 2, quantity: 1, unit: 'tonne' },
      ],
    });
    expect(Object.keys(errors).sort()).toEqual([
      'lines.0.quantity',
      'lines.1.ingredient',
      'lines.2.unit',
    ]);
  });
  it('requires a positive whole number of servings', () => {
    expect(validateRecipeDraft({ ...valid, servings: 0 })).toHaveProperty('servings');
    expect(validateRecipeDraft({ ...valid, servings: 2.5 })).toHaveProperty('servings');
  });
});

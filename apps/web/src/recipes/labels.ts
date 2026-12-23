import type { Aisle, Protein, RecipeType, Starch, Unit } from '@menus/shared';
import {
  Apple,
  Beef,
  Cake,
  CookingPot,
  Croissant,
  CupSoda,
  Fish,
  Milk,
  Package,
  Snowflake,
  UtensilsCrossed,
  Wheat,
  Wine,
} from 'lucide-vue-next';
import type { Component } from 'vue';

export const TYPE_LABELS: Record<RecipeType, string> = {
  dish: 'Plat',
  pastry: 'Pâtisserie',
  appetizer: 'Apéritif',
  other: 'Autres',
};

/** Pictogram shown when a recipe has no photo. */
export const TYPE_ICONS: Record<RecipeType, Component> = {
  dish: UtensilsCrossed,
  pastry: Cake,
  appetizer: Wine,
  other: CookingPot,
};

export const PROTEIN_LABELS: Record<Protein, string> = {
  beef: 'Bœuf',
  pork: 'Porc',
  chicken: 'Poulet',
  'other-poultry': 'Autre volaille',
  lamb: 'Agneau',
  fish: 'Poisson',
  seafood: 'Fruits de mer',
  eggs: 'Œufs',
  vegetarian: 'Végétarien',
};

export const STARCH_LABELS: Record<Starch, string> = {
  rice: 'Riz',
  pasta: 'Pâtes',
  potatoes: 'Pommes de terre',
  'semolina-wheat': 'Semoule et blé',
  legumes: 'Légumineuses',
  'bread-dough': 'Pain et pâte',
  none: 'Aucun',
};

export const AISLE_LABELS: Record<Aisle, string> = {
  produce: 'Fruits et légumes',
  butcher: 'Boucherie',
  fishmonger: 'Poissonnerie',
  dairy: 'Crèmerie',
  grocery: 'Épicerie',
  bakery: 'Boulangerie',
  frozen: 'Surgelés',
  drinks: 'Boissons',
  other: 'Autres',
};

/** Pictogram shown when an ingredient has no photo. */
export const AISLE_ICONS: Record<Aisle, Component> = {
  produce: Apple,
  butcher: Beef,
  fishmonger: Fish,
  dairy: Milk,
  grocery: Wheat,
  bakery: Croissant,
  frozen: Snowflake,
  drinks: CupSoda,
  other: Package,
};

const UNIT_LABELS: Record<Unit, [string, string]> = {
  g: ['g', 'g'],
  kg: ['kg', 'kg'],
  ml: ['ml', 'ml'],
  cl: ['cl', 'cl'],
  l: ['l', 'l'],
  piece: ['pièce', 'pièces'],
  tablespoon: ['cuillère à soupe', 'cuillères à soupe'],
  teaspoon: ['cuillère à café', 'cuillères à café'],
  pinch: ['pincée', 'pincées'],
  slice: ['tranche', 'tranches'],
  can: ['boîte', 'boîtes'],
  sachet: ['sachet', 'sachets'],
};

/** Unit name; plural from two, as in French. */
export function unitLabel(unit: Unit, quantity = 1): string {
  return UNIT_LABELS[unit][quantity >= 2 ? 1 : 0];
}

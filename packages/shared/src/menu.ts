import type { Protein, Starch } from './recipe.js';

/** A week has 14 slots: slot index = day * 2 + meal (0 = lunch, 1 = dinner), Monday first. */
export const MEALS = ['lunch', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];
export const DAYS_PER_WEEK = 7;
export const SLOTS_PER_WEEK = DAYS_PER_WEEK * MEALS.length;
/** Meals of one plat sit at most this many days apart. */
export const MAX_PLAT_GAP_DAYS = 2;
/** A plat is planned for two servings, and fills two slots. */
export const PLAT_SERVINGS = 2;
export const DEFAULT_MIN_QUICK = 2;
export const DEFAULT_MIN_FREEZABLE = 2;
export const MAX_MIN_PER_WEEK = SLOTS_PER_WEEK / 2;

export function slotIndex(day: number, meal: Meal): number {
  return day * MEALS.length + MEALS.indexOf(meal);
}

export function slotDay(index: number): number {
  return Math.floor(index / MEALS.length);
}

export function slotMeal(index: number): Meal {
  return MEALS[index % MEALS.length];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const time = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date ? null : time;
}

function formatDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** True for a real calendar date (YYYY-MM-DD) that falls on a Monday. */
export function isWeekStart(date: string): boolean {
  const time = parseDate(date);
  return time !== null && new Date(time).getUTCDay() === 1;
}

/** Monday of the week holding `date` (YYYY-MM-DD). */
export function weekStartOf(date: string): string {
  const time = parseDate(date);
  if (time === null) throw new Error(`Invalid date: ${date}`);
  const sinceMonday = (new Date(time).getUTCDay() + 6) % 7;
  return formatDate(time - sinceMonday * DAY_MS);
}

export function addWeeks(weekStart: string, weeks: number): string {
  const time = parseDate(weekStart);
  if (time === null) throw new Error(`Invalid date: ${weekStart}`);
  return formatDate(time + weeks * 7 * DAY_MS);
}

/** What the menu rules need to know about a recipe. */
export interface MenuDish {
  id: number;
  name: string;
  protein: Protein | null;
  starch: Starch | null;
  quick: boolean;
  freezable: boolean;
}

export interface MenuPreferences {
  minQuick: number;
  minFreezable: number;
}

/** An active slot and what it holds. */
export interface MenuMeal {
  index: number;
  recipe: MenuDish | null;
}

/** A rule that is not held. `days` are day indexes (0 = Monday), one per plat. */
export type MenuViolation =
  | { rule: 'protein'; value: Protein; days: number[] }
  | { rule: 'starch'; value: Starch; days: number[] }
  | { rule: 'quick'; have: number; min: number }
  | { rule: 'freezable'; have: number; min: number }
  | { rule: 'gap'; recipe: string; days: [number, number] };

export interface MenuReport {
  plats: number;
  quick: number;
  freezable: number;
  violations: MenuViolation[];
}

interface Plat {
  recipe: MenuDish;
  /** Slot indexes: two, or one for the odd plat. */
  slots: number[];
}

/**
 * Meals of one recipe come in pairs, in slot order: each pair is a plat.
 * Once proposed the two meals of a plat are independent, so this is derived from the recipes alone.
 */
function platsOf(meals: MenuMeal[]): Plat[] {
  const byRecipe = new Map<number, { recipe: MenuDish; slots: number[] }>();
  for (const meal of [...meals].sort((a, b) => a.index - b.index)) {
    if (!meal.recipe) continue;
    const entry = byRecipe.get(meal.recipe.id) ?? { recipe: meal.recipe, slots: [] };
    entry.slots.push(meal.index);
    byRecipe.set(meal.recipe.id, entry);
  }
  const plats: Plat[] = [];
  for (const { recipe, slots } of byRecipe.values()) {
    for (let i = 0; i < slots.length; i += 2) plats.push({ recipe, slots: slots.slice(i, i + 2) });
  }
  return plats;
}

/** Plats that share a protein (or starch) value, other than the ones that may repeat. */
function repeated<K extends string>(plats: Plat[], key: (p: Plat) => K | null, exempt: K) {
  const groups = new Map<K, Plat[]>();
  for (const plat of plats) {
    const value = key(plat);
    if (value === null || value === exempt) continue;
    groups.set(value, [...(groups.get(value) ?? []), plat]);
  }
  return [...groups].filter(([, group]) => group.length > 1);
}

const firstDays = (plats: Plat[]) => plats.map((p) => slotDay(p.slots[0])).sort((a, b) => a - b);

/** Counts the plats and lists every rule not held. Pure: shared by the proposal and the screen. */
export function evaluateMenu(meals: MenuMeal[], prefs: MenuPreferences): MenuReport {
  const plats = platsOf(meals);
  const quick = plats.filter((p) => p.recipe.quick).length;
  const freezable = plats.filter((p) => p.recipe.freezable).length;
  const violations: MenuViolation[] = [];
  for (const [value, group] of repeated(plats, (p) => p.recipe.protein, 'vegetarian')) {
    violations.push({ rule: 'protein', value, days: firstDays(group) });
  }
  for (const [value, group] of repeated(plats, (p) => p.recipe.starch, 'none')) {
    violations.push({ rule: 'starch', value, days: firstDays(group) });
  }
  if (quick < prefs.minQuick) violations.push({ rule: 'quick', have: quick, min: prefs.minQuick });
  if (freezable < prefs.minFreezable) {
    violations.push({ rule: 'freezable', have: freezable, min: prefs.minFreezable });
  }
  for (const plat of plats) {
    if (plat.slots.length < 2) continue;
    const [first, second] = plat.slots.map(slotDay);
    if (second - first > MAX_PLAT_GAP_DAYS) {
      violations.push({ rule: 'gap', recipe: plat.recipe.name, days: [first, second] });
    }
  }
  return { plats: plats.length, quick, freezable, violations };
}

export interface ProposedMeal {
  recipe: MenuDish;
  /** 1 or 2 for the first and second meal of a plat; null for the odd single meal. */
  part: 1 | 2 | null;
}

export interface ProposeInput {
  /** Indexes of the active slots. */
  active: number[];
  /** Recipes of type dish. */
  dishes: MenuDish[];
  prefs: MenuPreferences;
  random: () => number;
  /** Recipe ids of the previous proposal by slot: the new one differs when the book allows. */
  previous?: (number | null)[];
}

export interface ProposeResult {
  /** One entry per slot of the week; null where inactive, or when the book has no dish. */
  slots: (ProposedMeal | null)[];
}

const ATTEMPTS = 300;

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Groups of slots, each of two slots at most two days apart; `singles` slots may stand alone. */
function pairSlots(slots: number[], singles: number, random: () => number): number[][] | null {
  if (slots.length === 0) return [];
  const [first, ...rest] = slots;
  const asSingle = () => {
    if (singles === 0) return null;
    const tail = pairSlots(rest, singles - 1, random);
    return tail && [[first], ...tail];
  };
  const preferSingle = singles > 0 && random() < singles / slots.length;
  if (preferSingle) {
    const found = asSingle();
    if (found) return found;
  }
  const partners = rest.filter((s) => slotDay(s) - slotDay(first) <= MAX_PLAT_GAP_DAYS);
  for (const partner of shuffle(partners, random)) {
    const tail = pairSlots(
      rest.filter((s) => s !== partner),
      singles,
      random,
    );
    if (tail) return [[first, partner], ...tail];
  }
  return preferSingle ? null : asSingle();
}

/** The fewest single meals that let every active slot be placed. */
function groupSlots(active: number[], random: () => number): number[][] {
  for (let singles = active.length % 2; singles <= active.length; singles += 2) {
    const groups = pairSlots(active, singles, random);
    if (groups) return groups;
  }
  return active.map((s) => [s]);
}

/** Picks one recipe per plat: greedy, noisy, steering away from repeats and toward the minimums. */
function pickDishes(count: number, input: ProposeInput, noise: number): MenuDish[] {
  const { dishes, prefs, random } = input;
  const chosen: MenuDish[] = [];
  for (let k = 0; k < count; k++) {
    const unused = dishes.filter((d) => !chosen.includes(d));
    const pool = unused.length > 0 ? unused : dishes;
    const needQuick = chosen.filter((d) => d.quick).length < prefs.minQuick;
    const needFreezable = chosen.filter((d) => d.freezable).length < prefs.minFreezable;
    let best = pool[0];
    let bestCost = Infinity;
    for (const dish of pool) {
      const proteinClash =
        dish.protein &&
        dish.protein !== 'vegetarian' &&
        chosen.some((c) => c.protein === dish.protein);
      const starchClash =
        dish.starch && dish.starch !== 'none' && chosen.some((c) => c.starch === dish.starch);
      const cost =
        2 * (Number(!!proteinClash) + Number(!!starchClash)) -
        (needQuick && dish.quick ? 2 : 0) -
        (needFreezable && dish.freezable ? 2 : 0) +
        random() * noise;
      if (cost < bestCost) {
        best = dish;
        bestCost = cost;
      }
    }
    chosen.push(best);
  }
  return chosen;
}

/**
 * Fills every active slot with dishes. Tries many random arrangements and keeps the one that
 * breaks the fewest rules (ties: one that differs from the previous proposal).
 */
export function proposeMenu(input: ProposeInput): ProposeResult {
  const slots: (ProposedMeal | null)[] = Array.from({ length: SLOTS_PER_WEEK }, () => null);
  const active = [...new Set(input.active)].sort((a, b) => a - b);
  if (active.length === 0 || input.dishes.length === 0) return { slots };

  let best: { slots: (ProposedMeal | null)[]; score: number } | null = null;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const groups = groupSlots(active, input.random);
    const dishes = shuffle(pickDishes(groups.length, input, 0.5 + (attempt % 5)), input.random);
    const candidate: (ProposedMeal | null)[] = Array.from({ length: SLOTS_PER_WEEK }, () => null);
    groups.forEach((group, i) => {
      group.forEach((slot, n) => {
        candidate[slot] = {
          recipe: dishes[i],
          part: group.length === 2 ? ((n + 1) as 1 | 2) : null,
        };
      });
    });
    const report = evaluateMenu(
      active.map((index) => ({ index, recipe: candidate[index]?.recipe ?? null })),
      input.prefs,
    );
    const same =
      input.previous !== undefined &&
      candidate.every((s, i) => (s?.recipe.id ?? null) === (input.previous?.[i] ?? null));
    const score = report.violations.length * 10 + (same ? 1 : 0);
    if (!best || score < best.score) best = { slots: candidate, score };
    if (score === 0) break;
  }
  return { slots: best!.slots };
}

/**
 * Which meal of its plat each slot is, for the recipes held by every slot (`null` when empty).
 * Same pairing as `evaluateMenu`: the meals of a recipe go two by two in slot order, and a lone
 * meal belongs to no pair.
 */
export function assignParts(recipeIds: (number | null)[]): (1 | 2 | null)[] {
  const parts: (1 | 2 | null)[] = recipeIds.map(() => null);
  const open = new Map<number, number>();
  recipeIds.forEach((id, index) => {
    if (id === null) return;
    const first = open.get(id);
    if (first === undefined) {
      open.set(id, index);
      return;
    }
    parts[first] = 1;
    parts[index] = 2;
    open.delete(id);
  });
  return parts;
}

/** Identifies a violation by what it is about, not by the days it happens to list. */
function violationKey(violation: MenuViolation): string {
  switch (violation.rule) {
    case 'protein':
    case 'starch':
      return `${violation.rule}:${violation.value}`;
    case 'gap':
      return `gap:${violation.recipe}`;
    default:
      return violation.rule;
  }
}

export interface RankedCandidate<T extends MenuDish = MenuDish> {
  recipe: T;
  /** Rules the menu breaks with this candidate and did not break without it. */
  violations: MenuViolation[];
}

/**
 * Judges each candidate for the slot `index` by evaluating the menu with it in place. Candidates
 * that add no violation come first; each group keeps the order it was given.
 */
export function rankCandidates<T extends MenuDish>(
  meals: MenuMeal[],
  prefs: MenuPreferences,
  index: number,
  candidates: T[],
): RankedCandidate<T>[] {
  const before = new Set(evaluateMenu(meals, prefs).violations.map(violationKey));
  const others = meals.filter((m) => m.index !== index);
  const ranked = candidates.map((recipe) => ({
    recipe,
    violations: evaluateMenu([...others, { index, recipe }], prefs).violations.filter(
      (v) => !before.has(violationKey(v)),
    ),
  }));
  return [
    ...ranked.filter((r) => r.violations.length === 0),
    ...ranked.filter((r) => r.violations.length > 0),
  ];
}

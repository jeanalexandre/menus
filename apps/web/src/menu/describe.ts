import type { MenuViolation } from '@menus/shared';
import { PROTEIN_LABELS, STARCH_LABELS } from '../recipes/labels';

export const DAY_NAMES = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
] as const;

const TIMES = ['', '', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept'];

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const times = (n: number) => `${TIMES[n] || n} fois`;
const dayNames = (days: number[]) => days.map((d) => DAY_NAMES[d]).join(', ');

/** The sentence that names a rule not held, e.g. "poulet deux fois : lundi, mercredi". */
export function describeViolation(violation: MenuViolation): string {
  switch (violation.rule) {
    case 'protein':
      return `${PROTEIN_LABELS[violation.value].toLowerCase()} ${times(violation.days.length)} : ${dayNames(violation.days)}`;
    case 'starch':
      return `${STARCH_LABELS[violation.value].toLowerCase()} ${times(violation.days.length)} : ${dayNames(violation.days)}`;
    case 'quick':
      return `plats rapides : ${violation.have} au lieu de ${violation.min} au moins`;
    case 'freezable':
      return `plats congelables : ${violation.have} au lieu de ${violation.min} au moins`;
    case 'gap': {
      const [first, second] = violation.days;
      return `${violation.recipe} : ${DAY_NAMES[first]} et ${DAY_NAMES[second]}, plus de 2 jours entre les deux repas`;
    }
  }
}

function shift(weekStart: string, days: number): Date {
  const date = new Date(`${weekStart}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

/** "28 déc. – 3 janv." */
export function weekLabel(weekStart: string): string {
  const format = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return `${format.format(shift(weekStart, 0))} – ${format.format(shift(weekStart, 6))}`;
}

/** "Lundi 28" */
export function dayHeading(weekStart: string, day: number): string {
  return `${capitalize(DAY_NAMES[day])} ${shift(weekStart, day).getUTCDate()}`;
}

export const dayName = (day: number) => capitalize(DAY_NAMES[day]);

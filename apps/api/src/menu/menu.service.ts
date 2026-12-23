import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  PLAT_SERVINGS,
  SLOTS_PER_WEEK,
  isWeekStart,
  proposeMenu,
  slotDay,
  slotMeal,
  weekStartOf,
  type Meal,
  type MenuDish,
  type Protein,
  type Starch,
} from '@menus/shared';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { Household } from '../auth/household.entity.js';
import { Recipe } from '../recipes/recipe.entity.js';
import { toSummary } from '../recipes/recipes.service.js';
import type {
  MenuRecipeDto,
  MenuSlotDto,
  MenuUsesDto,
  MenuWeekDto,
  PreferencesDto,
} from './menu.dto.js';
import { MenuExtra, MenuSlot } from './menu-slot.entity.js';

function toMenuRecipe(row: Recipe): MenuRecipeDto {
  return {
    id: row.id,
    name: row.name,
    protein: row.protein as Protein | null,
    starch: row.starch as Starch | null,
    quick: row.quick,
    freezable: row.freezable,
    hasPhoto: row.hasPhoto,
  };
}

function toDish(row: Recipe): MenuDish {
  return {
    id: row.id,
    name: row.name,
    protein: row.protein as Protein | null,
    starch: row.starch as Starch | null,
    quick: row.quick,
    freezable: row.freezable,
  };
}

/** Every method takes the household of the session: another household's menu does not exist. */
@Injectable()
export class MenuService {
  constructor(
    @InjectRepository(MenuSlot) private readonly slots: Repository<MenuSlot>,
    @InjectRepository(MenuExtra) private readonly extras: Repository<MenuExtra>,
    @InjectRepository(Recipe) private readonly recipes: Repository<Recipe>,
    @InjectRepository(Household) private readonly households: Repository<Household>,
  ) {}

  async getWeek(householdId: number, weekStart: string): Promise<MenuWeekDto> {
    this.checkWeek(weekStart);
    const rows = await this.slots.find({ where: { householdId, weekStart } });
    const extraRows = await this.extras.find({
      where: { householdId, weekStart },
      order: { id: 'ASC' },
    });
    const ids = [
      ...new Set([
        ...rows.flatMap((r) => (r.recipeId === null ? [] : [r.recipeId])),
        ...extraRows.map((e) => e.recipeId),
      ]),
    ];
    const known = new Map(
      (ids.length > 0 ? await this.recipes.findBy({ householdId, id: In(ids) }) : []).map((r) => [
        r.id,
        r,
      ]),
    );
    const slots: MenuSlotDto[] = Array.from({ length: SLOTS_PER_WEEK }, (_, index) => {
      const day = slotDay(index);
      const meal = slotMeal(index);
      const row = rows.find((r) => r.day === day && r.meal === meal);
      const recipe = row?.recipeId != null ? known.get(row.recipeId) : undefined;
      return {
        day,
        meal,
        active: row?.active ?? true,
        recipe: recipe ? toMenuRecipe(recipe) : null,
        servings: recipe ? (row?.servings ?? null) : null,
        part: recipe ? ((row?.part ?? null) as 1 | 2 | null) : null,
      };
    });
    return {
      weekStart,
      dishCount: await this.recipes.countBy({ householdId, type: 'dish' }),
      preferences: await this.preferences(householdId),
      slots,
      extras: extraRows.flatMap((e) => {
        const recipe = known.get(e.recipeId);
        return recipe ? [{ id: e.id, servings: e.servings, recipe: toSummary(recipe) }] : [];
      }),
    };
  }

  async setActive(
    householdId: number,
    weekStart: string,
    day: number,
    meal: Meal,
    active: boolean,
  ): Promise<MenuWeekDto> {
    this.checkWeek(weekStart);
    const row =
      (await this.slots.findOneBy({ householdId, weekStart, day, meal })) ??
      emptySlot(householdId, weekStart, day, meal);
    row.active = active;
    if (!active) clearMeal(row);
    await this.slots.save(row);
    return this.getWeek(householdId, weekStart);
  }

  /** Fills every active slot, replacing what the week held. */
  async propose(householdId: number, weekStart: string): Promise<MenuWeekDto> {
    this.checkWeek(weekStart);
    const rows = await this.slots.find({ where: { householdId, weekStart } });
    const byIndex = (index: number) =>
      rows.find((r) => r.day === slotDay(index) && r.meal === slotMeal(index));
    const indexes = Array.from({ length: SLOTS_PER_WEEK }, (_, i) => i);
    const dishes = (await this.recipes.findBy({ householdId, type: 'dish' })).map(toDish);
    const preferences = await this.preferences(householdId);
    const { slots } = proposeMenu({
      active: indexes.filter((i) => byIndex(i)?.active ?? true),
      dishes,
      prefs: preferences,
      random: Math.random,
      previous: indexes.map((i) => byIndex(i)?.recipeId ?? null),
    });
    const saved = indexes.map((index) => {
      const row =
        byIndex(index) ?? emptySlot(householdId, weekStart, slotDay(index), slotMeal(index));
      const meal = slots[index];
      row.recipeId = meal?.recipe.id ?? null;
      row.servings = meal ? PLAT_SERVINGS : null;
      row.part = meal?.part ?? null;
      return row;
    });
    await this.slots.save(saved);
    return this.getWeek(householdId, weekStart);
  }

  async addExtra(householdId: number, weekStart: string, recipeId: number): Promise<MenuWeekDto> {
    this.checkWeek(weekStart);
    const recipe = await this.recipes.findOneBy({ id: recipeId, householdId });
    if (!recipe) throw new NotFoundException('Recipe not found.');
    if (recipe.type === 'dish') {
      throw new BadRequestException('Un plat se propose dans la semaine : il ne va pas hors menu.');
    }
    const extra = new MenuExtra();
    extra.householdId = householdId;
    extra.weekStart = weekStart;
    extra.recipeId = recipe.id;
    extra.servings = recipe.servings;
    await this.extras.save(extra);
    return this.getWeek(householdId, weekStart);
  }

  async removeExtra(householdId: number, weekStart: string, id: number): Promise<MenuWeekDto> {
    this.checkWeek(weekStart);
    const extra = await this.extras.findOneBy({ id, householdId, weekStart });
    if (!extra) throw new NotFoundException('Extra not found.');
    await this.extras.remove(extra);
    return this.getWeek(householdId, weekStart);
  }

  async setPreferences(householdId: number, input: PreferencesDto): Promise<PreferencesDto> {
    await this.households.update(householdId, {
      minQuick: input.minQuick,
      minFreezable: input.minFreezable,
    });
    return this.preferences(householdId);
  }

  /** Meals and extras of the week of `today` and later that use the recipe. */
  async menuUses(householdId: number, recipeId: number, today: string): Promise<MenuUsesDto> {
    if (!(await this.recipes.findOneBy({ id: recipeId, householdId }))) {
      throw new NotFoundException('Recipe not found.');
    }
    const weekStart = MoreThanOrEqual(weekStartOf(today));
    const meals = await this.slots.countBy({ householdId, recipeId, weekStart });
    const extras = await this.extras.countBy({ householdId, recipeId, weekStart });
    return { count: meals + extras };
  }

  private async preferences(householdId: number): Promise<PreferencesDto> {
    const household = await this.households.findOneBy({ id: householdId });
    return { minQuick: household?.minQuick ?? 2, minFreezable: household?.minFreezable ?? 2 };
  }

  private checkWeek(weekStart: string): void {
    if (!isWeekStart(weekStart)) {
      throw new BadRequestException('La semaine doit être désignée par son lundi (AAAA-MM-JJ).');
    }
  }
}

function emptySlot(householdId: number, weekStart: string, day: number, meal: Meal): MenuSlot {
  const row = new MenuSlot();
  row.householdId = householdId;
  row.weekStart = weekStart;
  row.day = day;
  row.meal = meal;
  row.active = true;
  clearMeal(row);
  return row;
}

function clearMeal(row: MenuSlot): void {
  row.recipeId = null;
  row.servings = null;
  row.part = null;
}

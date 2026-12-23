import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  buildShoppingItems,
  isWeekStart,
  slotIndex,
  type Meal,
  type ShoppingSource,
  type Unit,
} from '@menus/shared';
import { In, Repository } from 'typeorm';
import { MenuExtra, MenuSlot } from '../menu/menu-slot.entity.js';
import { Recipe } from '../recipes/recipe.entity.js';
import type { CheckDto, ShoppingListDto } from './shopping.dto.js';
import { ShoppingCheck } from './shopping-check.entity.js';

/** Every method takes the household of the session. */
@Injectable()
export class ShoppingService {
  constructor(
    @InjectRepository(MenuSlot) private readonly slots: Repository<MenuSlot>,
    @InjectRepository(MenuExtra) private readonly extras: Repository<MenuExtra>,
    @InjectRepository(Recipe) private readonly recipes: Repository<Recipe>,
    @InjectRepository(ShoppingCheck) private readonly checks: Repository<ShoppingCheck>,
  ) {}

  /** The list is computed from the menu at each call; only the checks are stored. */
  async getList(householdId: number, weekStart: string): Promise<ShoppingListDto> {
    this.checkWeek(weekStart);
    const meals = (await this.slots.find({ where: { householdId, weekStart, active: true } }))
      .filter((s) => s.recipeId !== null && s.servings !== null)
      .sort((a, b) => slotIndex(a.day, a.meal as Meal) - slotIndex(b.day, b.meal as Meal));
    const extras = (await this.extras.find({ where: { householdId, weekStart } })).sort(
      (a, b) => a.id - b.id,
    );
    const planned = [
      ...meals.map((m) => ({ recipeId: m.recipeId!, servings: m.servings! })),
      ...extras.map((e) => ({ recipeId: e.recipeId, servings: e.servings })),
    ];
    const ids = [...new Set(planned.map((p) => p.recipeId))];
    const known = new Map(
      (ids.length > 0 ? await this.recipes.findBy({ householdId, id: In(ids) }) : []).map((r) => [
        r.id,
        r,
      ]),
    );
    const sources = planned.flatMap(({ recipeId, servings }): ShoppingSource[] => {
      const recipe = known.get(recipeId);
      if (!recipe) return [];
      return [
        {
          recipeName: recipe.name,
          recipeServings: recipe.servings,
          servings,
          lines: [...recipe.lines]
            .sort((a, b) => a.position - b.position)
            .map((l) => ({
              ingredientId: l.ingredientId,
              name: l.ingredient.name,
              aisle: l.ingredient.aisle as never,
              hasPhoto: l.ingredient.hasPhoto,
              quantity: l.quantity,
              unit: l.unit as Unit,
            })),
        },
      ];
    });
    const stored = await this.checks.findBy({ householdId, weekStart });
    const stateOf = (ingredientId: number, kind: string) =>
      stored.find((c) => c.ingredientId === ingredientId && c.kind === kind);
    return {
      weekStart,
      items: buildShoppingItems(sources).map((item) => {
        const stock = stateOf(item.ingredientId, 'stock');
        const taken = stateOf(item.ingredientId, 'taken');
        return {
          ...item,
          inStock: stock?.checked ?? false,
          stockAt: stock ? stock.checkedAt.getTime() : null,
          taken: taken?.checked ?? false,
          takenAt: taken ? taken.checkedAt.getTime() : null,
        };
      }),
    };
  }

  /** Last check wins: a check older than the stored one is ignored, whatever its arrival order. */
  async applyChecks(
    householdId: number,
    weekStart: string,
    incoming: CheckDto[],
  ): Promise<ShoppingListDto> {
    const list = await this.getList(householdId, weekStart);
    const present = new Set(list.items.map((i) => i.ingredientId));
    const stored = await this.checks.findBy({ householdId, weekStart });
    const changed = new Map<string, ShoppingCheck>();
    for (const check of [...incoming].sort((a, b) => a.at - b.at)) {
      if (!present.has(check.ingredientId)) continue;
      const key = `${check.ingredientId}:${check.kind}`;
      let row = changed.get(key) ?? stored.find((c) => `${c.ingredientId}:${c.kind}` === key);
      if (row && row.checkedAt.getTime() >= check.at) continue;
      if (!row) {
        row = new ShoppingCheck();
        row.householdId = householdId;
        row.weekStart = weekStart;
        row.ingredientId = check.ingredientId;
        row.kind = check.kind;
      }
      row.checked = check.checked;
      row.checkedAt = new Date(check.at);
      changed.set(key, row);
    }
    if (changed.size > 0) await this.checks.save([...changed.values()]);
    return this.getList(householdId, weekStart);
  }

  private checkWeek(weekStart: string): void {
    if (!isWeekStart(weekStart)) {
      throw new BadRequestException('La semaine doit être désignée par son lundi (AAAA-MM-JJ).');
    }
  }
}

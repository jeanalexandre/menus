import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  validateRecipeDraft,
  type Protein,
  type RecipeDraft,
  type RecipeType,
  type Starch,
  type Unit,
} from '@menus/shared';
import { ILike, In, Repository } from 'typeorm';
import { PhotoStore } from '../photos/photo-store.js';
import { Ingredient } from './ingredient.entity.js';
import { toIngredientDto } from './ingredients.service.js';
import type { RecipeDto, RecipeSummaryDto } from './recipe.dto.js';
import { Recipe, RecipeLine } from './recipe.entity.js';

export function toSummary(row: Recipe): RecipeSummaryDto {
  return {
    id: row.id,
    name: row.name,
    type: row.type as RecipeType,
    quick: row.quick,
    freezable: row.freezable,
    servings: row.servings,
    hasPhoto: row.hasPhoto,
    protein: row.protein as Protein | null,
    starch: row.starch as Starch | null,
  };
}

function toDto(row: Recipe): RecipeDto {
  return {
    ...toSummary(row),
    instructions: row.instructions,
    visibility: row.visibility,
    lines: [...row.lines]
      .sort((a, b) => a.position - b.position)
      .map((line) => ({
        ingredient: toIngredientDto(line.ingredient),
        quantity: line.quantity,
        unit: line.unit as Unit,
      })),
  };
}

/** Every method takes the household of the session: a recipe of another household does not exist. */
@Injectable()
export class RecipesService {
  constructor(
    @InjectRepository(Recipe) private readonly recipes: Repository<Recipe>,
    @InjectRepository(Ingredient) private readonly ingredients: Repository<Ingredient>,
    private readonly photos: PhotoStore,
  ) {}

  async list(
    householdId: number,
    filter: { q?: string; type?: RecipeType },
  ): Promise<RecipeSummaryDto[]> {
    const q = filter.q?.trim();
    const rows = await this.recipes.find({
      where: {
        householdId,
        ...(filter.type ? { type: filter.type } : {}),
        ...(q ? { name: ILike(`%${q.replace(/[\\%_]/g, '\\$&')}%`) } : {}),
      },
      order: { name: 'ASC' },
    });
    return rows.map(toSummary);
  }

  async get(householdId: number, id: number): Promise<RecipeDto> {
    return toDto(await this.find(householdId, id));
  }

  async create(householdId: number, draft: RecipeDraft): Promise<RecipeDto> {
    await this.check(draft);
    const row = new Recipe();
    row.householdId = householdId;
    row.visibility = 'private';
    row.hasPhoto = false;
    this.fill(row, draft);
    return this.reload(householdId, await this.recipes.save(row));
  }

  async update(householdId: number, id: number, draft: RecipeDraft): Promise<RecipeDto> {
    const row = await this.find(householdId, id);
    await this.check(draft);
    this.fill(row, draft);
    return this.reload(householdId, await this.recipes.save(row));
  }

  async remove(householdId: number, id: number): Promise<void> {
    const row = await this.find(householdId, id);
    await this.recipes.remove(row);
    await this.photos.remove('recipes', id);
  }

  async setPhoto(householdId: number, id: number, image: Buffer): Promise<void> {
    await this.find(householdId, id);
    await this.photos.save('recipes', id, image);
    await this.recipes.update(id, { hasPhoto: true });
  }

  /** A save leaves the lines with their `ingredientId` only: read the recipe back with its relations. */
  private async reload(householdId: number, saved: Recipe): Promise<RecipeDto> {
    return toDto(await this.find(householdId, saved.id));
  }

  private async find(householdId: number, id: number): Promise<Recipe> {
    const row = await this.recipes.findOneBy({ id, householdId });
    if (!row) throw new NotFoundException('Recipe not found.');
    return row;
  }

  private async check(draft: RecipeDraft): Promise<void> {
    const errors = validateRecipeDraft(draft);
    if (Object.keys(errors).length > 0) {
      throw new BadRequestException({ message: Object.values(errors).join(' '), errors });
    }
    const ids = [...new Set(draft.lines.map((line) => line.ingredientId as number))];
    const known = await this.ingredients.findBy({ id: In(ids) });
    if (known.length !== ids.length) {
      throw new BadRequestException('Un ingrédient de la recette n’existe pas.');
    }
  }

  private fill(row: Recipe, draft: RecipeDraft): void {
    const isDish = draft.type === 'dish';
    row.name = draft.name.trim();
    row.type = draft.type;
    row.quick = draft.quick;
    row.freezable = draft.freezable;
    row.servings = draft.servings;
    row.instructions = draft.instructions;
    row.protein = isDish ? draft.protein : null;
    row.starch = isDish ? draft.starch : null;
    row.lines = draft.lines.map((line, position) => {
      const entity = new RecipeLine();
      entity.position = position;
      entity.ingredientId = line.ingredientId as number;
      entity.quantity = line.quantity as number;
      entity.unit = line.unit as string;
      return entity;
    });
  }
}

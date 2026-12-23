import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { normalizeName, type Aisle } from '@menus/shared';
import { Like, Repository } from 'typeorm';
import { PhotoStore } from '../photos/photo-store.js';
import type { IngredientDto } from './ingredient.dto.js';
import { Ingredient } from './ingredient.entity.js';

export const SEARCH_LIMIT = 20;

export function toIngredientDto(row: Ingredient): IngredientDto {
  return { id: row.id, name: row.name, aisle: row.aisle as Aisle, hasPhoto: row.hasPhoto };
}

@Injectable()
export class IngredientsService {
  constructor(
    @InjectRepository(Ingredient) private readonly repository: Repository<Ingredient>,
    private readonly photos: PhotoStore,
  ) {}

  async search(query: string | undefined): Promise<IngredientDto[]> {
    const key = normalizeName(query ?? '').replace(/[\\%_]/g, '\\$&');
    const rows = await this.repository.find({
      where: { nameKey: Like(`%${key}%`) },
      order: { name: 'ASC' },
      take: SEARCH_LIMIT,
    });
    return rows.map(toIngredientDto);
  }

  async get(id: number): Promise<IngredientDto> {
    const row = await this.repository.findOneBy({ id });
    if (!row) throw new NotFoundException('Ingredient not found.');
    return toIngredientDto(row);
  }

  async create(name: string, aisle: Aisle): Promise<IngredientDto> {
    const nameKey = normalizeName(name);
    if (nameKey === '') throw new ConflictException('Saisissez le nom de l’ingrédient.');
    const existing = await this.repository.findOneBy({ nameKey });
    if (existing) {
      throw new ConflictException({
        message: `L’ingrédient « ${existing.name} » existe déjà.`,
        existing: toIngredientDto(existing),
      });
    }
    const saved = await this.repository.save({
      name: name.trim().replace(/\s+/g, ' '),
      nameKey,
      aisle,
      hasPhoto: false,
    });
    return toIngredientDto(saved);
  }

  /** The reference is shared: a photo can be added to an ingredient that has none, not replaced. */
  async setPhoto(id: number, image: Buffer): Promise<void> {
    const row = await this.repository.findOneBy({ id });
    if (!row) throw new NotFoundException('Ingredient not found.');
    if (row.hasPhoto) throw new ConflictException('Cet ingrédient a déjà une photo.');
    await this.photos.save('ingredients', id, image);
    await this.repository.update(id, { hasPhoto: true });
  }
}

import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { RecipeDraft } from '@menus/shared';
import { describe, expect, it } from 'vitest';
import type { Ingredient } from './ingredient.entity.js';
import type { Recipe } from './recipe.entity.js';
import { RecipesService } from './recipes.service.js';

const tomato: Ingredient = {
  id: 1,
  name: 'Tomate',
  nameKey: 'tomate',
  aisle: 'produce',
  hasPhoto: false,
};

const draft: RecipeDraft = {
  name: 'Poulet rôti',
  type: 'dish',
  quick: false,
  freezable: true,
  servings: 4,
  instructions: 'Enfournez.',
  protein: 'chicken',
  starch: 'potatoes',
  lines: [{ ingredientId: 1, quantity: 2, unit: 'piece' }],
};

function setup() {
  const rows: Recipe[] = [];
  let nextId = 1;
  const recipes = {
    find: async ({ where }: { where: Record<string, unknown> & { name?: { value: string } } }) =>
      rows.filter(
        (r) =>
          r.householdId === where.householdId &&
          (!where.type || r.type === where.type) &&
          (!where.name ||
            r.name.toLowerCase().includes(where.name.value.replace(/%/g, '').toLowerCase())),
      ),
    // Like TypeORM: eager relations are loaded by a find, not by a save.
    findOneBy: async (where: { id: number; householdId: number }) => {
      const found = rows.find((r) => r.id === where.id && r.householdId === where.householdId);
      return found
        ? ({ ...found, lines: found.lines.map((l) => ({ ...l, ingredient: tomato })) } as Recipe)
        : null;
    },
    save: async (row: Recipe) => {
      const stored = {
        ...row,
        lines: row.lines.map((l) => ({ ...l, ingredient: undefined })),
      } as unknown as Recipe;
      if (!row.id) {
        row.id = nextId++;
        stored.id = row.id;
        rows.push(stored);
      } else {
        rows[rows.findIndex((r) => r.id === row.id)] = stored;
      }
      return row;
    },
    remove: async (row: Recipe) => void rows.splice(rows.indexOf(row), 1),
    update: async (id: number, patch: Partial<Recipe>) => {
      Object.assign(
        rows.find((r) => r.id === id)!,
        patch,
      );
    },
  };
  const ingredients = {
    findBy: async ({ id }: { id: { value: number[] } }) =>
      [tomato].filter((i) => id.value.includes(i.id)),
  };
  const photos = {
    saved: [] as number[],
    removed: [] as number[],
    save: async (_k: string, id: number) => void photos.saved.push(id),
    remove: async (_k: string, id: number) => void photos.removed.push(id),
  };
  return {
    rows,
    photos,
    service: new RecipesService(recipes as never, ingredients as never, photos as never),
  };
}

describe('RecipesService', () => {
  it('creates a recipe in the household of the session, private', async () => {
    const { service, rows } = setup();
    const created = await service.create(7, draft);
    expect(rows[0]).toMatchObject({ householdId: 7, visibility: 'private' });
    expect(created).toMatchObject({
      name: 'Poulet rôti',
      protein: 'chicken',
      hasPhoto: false,
      lines: [{ quantity: 2, unit: 'piece', ingredient: { id: 1, name: 'Tomate' } }],
    });
  });

  it('lists the protein and starch of each recipe, for the menu rules', async () => {
    const { service } = setup();
    await service.create(1, draft);
    const [summary] = await service.list(1, {});
    expect(summary).toMatchObject({ protein: 'chicken', starch: draft.starch });
  });

  it('keeps no protein nor starch for a recipe that is not a dish', async () => {
    const { service } = setup();
    const created = await service.create(1, { ...draft, type: 'pastry' });
    expect(created.protein).toBeNull();
    expect(created.starch).toBeNull();
  });

  it('refuses an invalid recipe, naming the fields', async () => {
    const { service } = setup();
    const error = await service
      .create(1, { ...draft, name: '', protein: null, lines: [] })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect(Object.keys((error as BadRequestException).getResponse() as object)).toContain('errors');
    expect(
      ((error as BadRequestException).getResponse() as { errors: object }).errors,
    ).toHaveProperty('name');
  });

  it('refuses a line whose ingredient does not exist', async () => {
    const { service } = setup();
    await expect(
      service.create(1, { ...draft, lines: [{ ingredientId: 99, quantity: 1, unit: 'g' }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists only the household recipes, filtered by type and name', async () => {
    const { service } = setup();
    await service.create(1, draft);
    await service.create(1, { ...draft, name: 'Tarte', type: 'pastry' });
    await service.create(2, { ...draft, name: 'Poulet du voisin' });
    expect((await service.list(1, {})).map((r) => r.name).sort()).toEqual(['Poulet rôti', 'Tarte']);
    expect((await service.list(1, { type: 'pastry' })).map((r) => r.name)).toEqual(['Tarte']);
    expect((await service.list(1, { q: 'poulet' })).map((r) => r.name)).toEqual(['Poulet rôti']);
  });

  it('does not show or change a recipe of another household', async () => {
    const { service } = setup();
    const { id } = await service.create(1, draft);
    await expect(service.get(2, id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.update(2, id, draft)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(2, id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates a recipe, replacing its lines', async () => {
    const { service } = setup();
    const { id } = await service.create(1, draft);
    const updated = await service.update(1, id, {
      ...draft,
      name: 'Poulet citron',
      lines: [{ ingredientId: 1, quantity: 3, unit: 'g' }],
    });
    expect(updated).toMatchObject({
      id,
      name: 'Poulet citron',
      lines: [{ quantity: 3, unit: 'g' }],
    });
  });

  it('deletes a recipe and its photos', async () => {
    const { service, rows, photos } = setup();
    const { id } = await service.create(1, draft);
    await service.remove(1, id);
    expect(rows).toHaveLength(0);
    expect(photos.removed).toEqual([id]);
  });

  it('stores a photo for a recipe of the household', async () => {
    const { service, photos, rows } = setup();
    const { id } = await service.create(1, draft);
    await service.setPhoto(1, id, Buffer.from('x'));
    expect(photos.saved).toEqual([id]);
    expect(rows[0].hasPhoto).toBe(true);
    await expect(service.setPhoto(2, id, Buffer.from('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

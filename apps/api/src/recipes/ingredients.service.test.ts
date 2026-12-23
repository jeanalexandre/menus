import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { Ingredient } from './ingredient.entity.js';
import { IngredientsService } from './ingredients.service.js';

function setup(initial: Partial<Ingredient>[] = []) {
  const rows: Ingredient[] = initial.map((r, i) => ({
    id: i + 1,
    name: '',
    nameKey: '',
    aisle: 'other',
    hasPhoto: false,
    ...r,
  }));
  const repository = {
    find: async ({ where }: { where: { nameKey: { value: string } } }) => {
      const pattern = where.nameKey.value;
      const needle = pattern.replace(/^%|%$/g, '');
      return rows.filter((r) => r.nameKey.includes(needle));
    },
    findOneBy: async (where: Partial<Ingredient>) =>
      rows.find((r) => (where.id ? r.id === where.id : r.nameKey === where.nameKey)) ?? null,
    save: async (row: Partial<Ingredient>) => {
      const saved = { id: rows.length + 1, hasPhoto: false, ...row } as Ingredient;
      rows.push(saved);
      return saved;
    },
    update: async (id: number, patch: Partial<Ingredient>) => {
      Object.assign(
        rows.find((r) => r.id === id)!,
        patch,
      );
    },
  };
  const saved: Buffer[] = [];
  const photos = {
    save: async (_kind: string, _id: number, buffer: Buffer) => void saved.push(buffer),
  };
  return {
    rows,
    saved,
    service: new IngredientsService(repository as never, photos as never),
  };
}

describe('IngredientsService', () => {
  it('creates an ingredient with its aisle', async () => {
    const { service } = setup();
    await expect(service.create('Tomate', 'produce')).resolves.toMatchObject({
      name: 'Tomate',
      aisle: 'produce',
      hasPhoto: false,
    });
  });

  it('refuses a name already taken, ignoring case and accents, and proposes the existing one', async () => {
    const { service } = setup([
      { name: 'Crème fraîche', nameKey: 'creme fraiche', aisle: 'dairy' },
    ]);
    const error = await service.create('  CREME  fraiche', 'grocery').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      existing: { id: 1, name: 'Crème fraîche', aisle: 'dairy' },
    });
  });

  it('searches by name without case or accents', async () => {
    const { service } = setup([
      { name: 'Crème fraîche', nameKey: 'creme fraiche' },
      { name: 'Tomate', nameKey: 'tomate' },
    ]);
    const found = await service.search('CRÈ');
    expect(found.map((i) => i.name)).toEqual(['Crème fraîche']);
  });

  it('stores a photo for an ingredient that has none', async () => {
    const { service, rows, saved } = setup([{ name: 'Tomate', nameKey: 'tomate' }]);
    await service.setPhoto(1, Buffer.from('x'));
    expect(saved).toHaveLength(1);
    expect(rows[0].hasPhoto).toBe(true);
  });

  it('does not replace the photo of a shared ingredient', async () => {
    const { service } = setup([{ name: 'Tomate', nameKey: 'tomate', hasPhoto: true }]);
    await expect(service.setPhoto(1, Buffer.from('x'))).rejects.toBeInstanceOf(ConflictException);
  });

  it('reads one ingredient', async () => {
    const { service } = setup([{ name: 'Tomate', nameKey: 'tomate' }]);
    await expect(service.get(1)).resolves.toMatchObject({ id: 1, name: 'Tomate' });
    await expect(service.get(2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers not found for an unknown ingredient', async () => {
    const { service } = setup();
    await expect(service.setPhoto(9, Buffer.from('x'))).rejects.toBeInstanceOf(NotFoundException);
  });
});

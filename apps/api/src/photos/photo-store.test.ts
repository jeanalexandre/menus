import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidPhotoError, PhotoStore } from './photo-store.js';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'photos-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#c33' } })
    .png()
    .toBuffer();

describe('PhotoStore', () => {
  it('writes a thumbnail and a large size, both resized', async () => {
    const store = new PhotoStore(dir);
    await store.save('recipes', 7, await png(2000, 1500));
    const thumb = await sharp(await readFile(store.path('recipes', 7, 'thumb'))).metadata();
    const large = await sharp(await readFile(store.path('recipes', 7, 'large'))).metadata();
    expect(thumb.width).toBeLessThanOrEqual(160);
    expect(large.width).toBe(1200);
  });

  it('does not enlarge a small image', async () => {
    const store = new PhotoStore(dir);
    await store.save('ingredients', 1, await png(100, 100));
    const large = await sharp(await readFile(store.path('ingredients', 1, 'large'))).metadata();
    expect(large.width).toBe(100);
  });

  it('refuses a file that is not an image', async () => {
    const store = new PhotoStore(dir);
    await expect(store.save('recipes', 1, Buffer.from('not an image'))).rejects.toBeInstanceOf(
      InvalidPhotoError,
    );
  });

  it('removes both sizes', async () => {
    const store = new PhotoStore(dir);
    await store.save('recipes', 3, await png(50, 50));
    await store.remove('recipes', 3);
    await expect(stat(store.path('recipes', 3, 'thumb'))).rejects.toThrow();
    await expect(store.remove('recipes', 3)).resolves.toBeUndefined();
  });
});

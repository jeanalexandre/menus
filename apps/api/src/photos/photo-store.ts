import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export type PhotoKind = 'recipes' | 'ingredients';
export type PhotoSize = 'thumb' | 'large';

const WIDTHS: Record<PhotoSize, number> = { thumb: 160, large: 1200 };

export class InvalidPhotoError extends Error {}

/** Photos on the volume: one thumbnail and one large WebP per recipe or ingredient. */
export class PhotoStore {
  constructor(private readonly dir: string) {}

  path(kind: PhotoKind, id: number, size: PhotoSize): string {
    return join(this.dir, kind, `${id}-${size}.webp`);
  }

  async save(kind: PhotoKind, id: number, input: Buffer): Promise<void> {
    const rendered: Record<PhotoSize, Buffer> = { thumb: Buffer.alloc(0), large: Buffer.alloc(0) };
    try {
      for (const size of ['thumb', 'large'] as const) {
        rendered[size] = await sharp(input)
          .rotate()
          .resize({ width: WIDTHS[size], withoutEnlargement: true })
          .webp()
          .toBuffer();
      }
    } catch {
      throw new InvalidPhotoError('The file is not an image.');
    }
    await mkdir(join(this.dir, kind), { recursive: true });
    for (const size of ['thumb', 'large'] as const) {
      await writeFile(this.path(kind, id, size), rendered[size]);
    }
  }

  async remove(kind: PhotoKind, id: number): Promise<void> {
    for (const size of ['thumb', 'large'] as const) {
      await rm(this.path(kind, id, size), { force: true });
    }
  }
}

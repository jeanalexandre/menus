import { afterEach, describe, expect, it, vi } from 'vitest';
import { photoUrl, uploadPhoto, validatePhoto } from './photo';

const file = (type: string, size: number) => new File([new Uint8Array(size)], 'p', { type });

describe('validatePhoto', () => {
  it('accepts an image up to 10 MB', () => {
    expect(validatePhoto(file('image/jpeg', 1000))).toBeNull();
    expect(validatePhoto(file('image/png', 10 * 1024 * 1024))).toBeNull();
  });
  it('refuses a file that is not an image', () => {
    expect(validatePhoto(file('application/pdf', 10))).toMatch(/image/);
  });
  it('refuses a file over 10 MB', () => {
    expect(validatePhoto(file('image/jpeg', 10 * 1024 * 1024 + 1))).toMatch(/10 Mo/);
  });
});

describe('photoUrl', () => {
  it('points at the API, thumbnail by default', () => {
    expect(photoUrl('recipes', 4)).toBe('/api/recipes/4/photo?size=thumb');
    expect(photoUrl('ingredients', 2, 'large')).toBe('/api/ingredients/2/photo?size=large');
  });
});

describe('uploadPhoto', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the file and returns no message on success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(uploadPhoto('recipes', 4, file('image/png', 5))).resolves.toBeNull();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recipes/4/photo');
    expect(fetchMock.mock.calls[0][1].body).toBeInstanceOf(FormData);
  });

  it('says what failed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 400 })));
    await expect(uploadPhoto('recipes', 4, file('image/png', 5))).resolves.toMatch(/image/);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 413 })));
    await expect(uploadPhoto('recipes', 4, file('image/png', 5))).resolves.toMatch(/10 Mo/);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    await expect(uploadPhoto('recipes', 4, file('image/png', 5))).resolves.toMatch(/Réessayez/);
  });
});

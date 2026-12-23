import { PHOTO_MAX_BYTES } from '@menus/shared';

export type PhotoKind = 'recipes' | 'ingredients';

const NOT_AN_IMAGE = 'Ce fichier n’est pas une image. Choisissez une photo JPEG, PNG ou WebP.';
const TOO_LARGE = 'Cette photo dépasse 10 Mo. Choisissez une photo plus légère.';

export function photoUrl(kind: PhotoKind, id: number, size: 'thumb' | 'large' = 'thumb'): string {
  return `/api/${kind}/${id}/photo?size=${size}`;
}

/** The message to show when the file is refused before sending, or null when it can go. */
export function validatePhoto(file: File): string | null {
  if (!file.type.startsWith('image/')) return NOT_AN_IMAGE;
  if (file.size > PHOTO_MAX_BYTES) return TOO_LARGE;
  return null;
}

/** Sends the photo; returns the message to show on failure, null on success. */
export async function uploadPhoto(kind: PhotoKind, id: number, file: File): Promise<string | null> {
  const body = new FormData();
  body.append('file', file);
  try {
    const response = await fetch(`/api/${kind}/${id}/photo`, { method: 'POST', body });
    if (response.ok) return null;
    if (response.status === 413) return TOO_LARGE;
    if (response.status === 400) return NOT_AN_IMAGE;
    if (response.status === 409) return 'Cet ingrédient a déjà une photo.';
  } catch {
    // network failure: same advice as any other failure
  }
  return 'La photo n’a pas été envoyée. Réessayez.';
}

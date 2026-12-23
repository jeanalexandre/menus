import { BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PHOTO_MAX_BYTES } from '@menus/shared';
import { InvalidPhotoError } from './photo-store.js';

/** Multipart field `file`, held in memory up to 10 MB (413 beyond). */
export const photoInterceptor = () =>
  FileInterceptor('file', { limits: { fileSize: PHOTO_MAX_BYTES } });

export function uploadedFile(file: Express.Multer.File | undefined): Buffer {
  if (!file) throw new BadRequestException('Envoyez un fichier image.');
  return file.buffer;
}

export async function refuseInvalidPhoto<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof InvalidPhotoError) {
      throw new BadRequestException('Le fichier n’est pas une image.');
    }
    throw error;
  }
}

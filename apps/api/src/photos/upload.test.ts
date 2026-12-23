import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { InvalidPhotoError } from './photo-store.js';
import { refuseInvalidPhoto, uploadedFile } from './upload.js';

describe('uploadedFile', () => {
  it('returns the content of the sent file', () => {
    expect(uploadedFile({ buffer: Buffer.from('a') } as Express.Multer.File)).toEqual(
      Buffer.from('a'),
    );
  });
  it('refuses a request without file', () => {
    expect(() => uploadedFile(undefined)).toThrow(BadRequestException);
  });
});

describe('refuseInvalidPhoto', () => {
  it('turns an unreadable image into a 400', async () => {
    await expect(
      refuseInvalidPhoto(async () => {
        throw new InvalidPhotoError('x');
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('lets other errors through', async () => {
    await expect(
      refuseInvalidPhoto(async () => {
        throw new Error('disk');
      }),
    ).rejects.toThrow('disk');
  });
});

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import type { PhotoSize } from '../photos/photo-store.js';

export class PhotoSizeQuery {
  @ApiPropertyOptional({ enum: ['thumb', 'large'], default: 'thumb' })
  @IsOptional()
  @IsIn(['thumb', 'large'])
  size?: PhotoSize;
}

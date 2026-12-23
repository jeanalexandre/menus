import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { AISLES, type Aisle } from '@menus/shared';

export class IngredientDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: AISLES })
  aisle: Aisle;

  @ApiProperty()
  hasPhoto: boolean;
}

export class CreateIngredientDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ enum: AISLES })
  @IsIn(AISLES)
  aisle: Aisle;
}

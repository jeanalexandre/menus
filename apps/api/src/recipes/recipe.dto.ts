import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  PROTEINS,
  RECIPE_TYPES,
  STARCHES,
  UNITS,
  type Protein,
  type RecipeDraft,
  type RecipeType,
  type Starch,
  type Unit,
} from '@menus/shared';
import { IngredientDto } from './ingredient.dto.js';

export class RecipeLineInputDto {
  @ApiProperty()
  @IsInt()
  ingredientId: number;

  @ApiProperty({ minimum: 0, exclusiveMinimum: true })
  @IsNumber()
  @IsPositive()
  quantity: number;

  @ApiProperty({ enum: UNITS })
  @IsIn(UNITS)
  unit: Unit;
}

export class RecipeInputDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  name: string;

  @ApiProperty({ enum: RECIPE_TYPES })
  @IsIn(RECIPE_TYPES)
  type: RecipeType;

  @ApiProperty()
  @IsBoolean()
  quick: boolean;

  @ApiProperty()
  @IsBoolean()
  freezable: boolean;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  servings: number;

  @ApiProperty()
  @IsString()
  @MaxLength(20000)
  instructions: string;

  @ApiPropertyOptional({ enum: PROTEINS, nullable: true, description: 'Required for a dish.' })
  @IsOptional()
  @IsIn(PROTEINS)
  protein?: Protein | null;

  @ApiPropertyOptional({ enum: STARCHES, nullable: true, description: 'Required for a dish.' })
  @IsOptional()
  @IsIn(STARCHES)
  starch?: Starch | null;

  @ApiProperty({ type: [RecipeLineInputDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => RecipeLineInputDto)
  lines: RecipeLineInputDto[];
}

export class RecipeLineDto {
  @ApiProperty({ type: IngredientDto })
  ingredient: IngredientDto;

  @ApiProperty()
  quantity: number;

  @ApiProperty({ enum: UNITS })
  unit: Unit;
}

export class RecipeSummaryDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: RECIPE_TYPES })
  type: RecipeType;

  @ApiProperty()
  quick: boolean;

  @ApiProperty()
  freezable: boolean;

  @ApiProperty()
  servings: number;

  @ApiProperty()
  hasPhoto: boolean;
}

export class RecipeDto extends RecipeSummaryDto {
  @ApiProperty()
  instructions: string;

  @ApiProperty({ enum: PROTEINS, nullable: true })
  protein: Protein | null;

  @ApiProperty({ enum: STARCHES, nullable: true })
  starch: Starch | null;

  @ApiProperty({ example: 'private' })
  visibility: string;

  @ApiProperty({ type: [RecipeLineDto] })
  lines: RecipeLineDto[];
}

export function toDraft(input: RecipeInputDto): RecipeDraft {
  return {
    name: input.name,
    type: input.type,
    quick: input.quick,
    freezable: input.freezable,
    servings: input.servings,
    instructions: input.instructions,
    protein: input.protein ?? null,
    starch: input.starch ?? null,
    lines: input.lines.map((l) => ({
      ingredientId: l.ingredientId,
      quantity: l.quantity,
      unit: l.unit,
    })),
  };
}

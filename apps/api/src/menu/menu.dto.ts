import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min, ValidateNested } from 'class-validator';
import {
  MAX_MIN_PER_WEEK,
  MEALS,
  PROTEINS,
  STARCHES,
  type Meal,
  type Protein,
  type Starch,
} from '@menus/shared';
import { RecipeSummaryDto } from '../recipes/recipe.dto.js';

export class PreferencesDto {
  @ApiProperty({ minimum: 0, maximum: MAX_MIN_PER_WEEK })
  @IsInt()
  @Min(0)
  @Max(MAX_MIN_PER_WEEK)
  minQuick: number;

  @ApiProperty({ minimum: 0, maximum: MAX_MIN_PER_WEEK })
  @IsInt()
  @Min(0)
  @Max(MAX_MIN_PER_WEEK)
  minFreezable: number;
}

export class SetActiveDto {
  @ApiProperty()
  @IsBoolean()
  active: boolean;
}

export class SetMealDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The dish, or null to empty the slot.',
  })
  @IsOptional()
  @IsInt()
  recipeId: number | null;

  @ApiProperty({ required: false, minimum: 1, description: 'Defaults to a plat’s servings.' })
  @IsOptional()
  @IsInt()
  @Min(1)
  servings?: number;
}

export class SlotRefDto {
  @ApiProperty({ minimum: 0, maximum: 6 })
  @IsInt()
  @Min(0)
  @Max(6)
  day: number;

  @ApiProperty({ enum: MEALS })
  @IsIn(MEALS)
  meal: Meal;
}

export class SwapDto {
  @ApiProperty({ type: SlotRefDto })
  @ValidateNested()
  @Type(() => SlotRefDto)
  from: SlotRefDto;

  @ApiProperty({ type: SlotRefDto })
  @ValidateNested()
  @Type(() => SlotRefDto)
  to: SlotRefDto;
}

export class AddExtraDto {
  @ApiProperty()
  @IsInt()
  recipeId: number;
}

export class MenuRecipeDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: PROTEINS, nullable: true })
  protein: Protein | null;

  @ApiProperty({ enum: STARCHES, nullable: true })
  starch: Starch | null;

  @ApiProperty()
  quick: boolean;

  @ApiProperty()
  freezable: boolean;

  @ApiProperty()
  hasPhoto: boolean;
}

export class MenuSlotDto {
  @ApiProperty({ minimum: 0, maximum: 6, description: '0 is Monday.' })
  day: number;

  @ApiProperty({ enum: MEALS })
  meal: Meal;

  @ApiProperty()
  active: boolean;

  @ApiProperty({ type: MenuRecipeDto, nullable: true })
  recipe: MenuRecipeDto | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Servings planned for this meal.' })
  servings: number | null;

  @ApiProperty({
    type: Number,
    enum: [1, 2],
    nullable: true,
    description: 'Which meal of its plat this was proposed as; null for a single meal.',
  })
  part: 1 | 2 | null;
}

export class MenuExtraDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  servings: number;

  @ApiProperty({ type: RecipeSummaryDto })
  recipe: RecipeSummaryDto;
}

export class MenuWeekDto {
  @ApiProperty({ example: '2026-12-28', description: 'Monday of the week.' })
  weekStart: string;

  @ApiProperty({ description: 'Recipes of type dish in the book.' })
  dishCount: number;

  @ApiProperty({ type: PreferencesDto })
  preferences: PreferencesDto;

  @ApiProperty({ type: [MenuSlotDto], description: 'The 14 slots, Monday lunch first.' })
  slots: MenuSlotDto[];

  @ApiProperty({ type: [MenuExtraDto] })
  extras: MenuExtraDto[];
}

export class MenuUsesDto {
  @ApiProperty({
    description: 'Meals and extras of the current and later weeks that use the recipe.',
  })
  count: number;
}

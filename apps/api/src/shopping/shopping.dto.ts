import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsInt,
  IsPositive,
  Max,
  ValidateNested,
} from 'class-validator';
import { AISLES, UNITS, type Aisle, type Unit } from '@menus/shared';

export const CHECK_KINDS = ['stock', 'taken'] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];

/** Upper bound of a client clock in ms (year 2200): keeps a value Postgres can store. */
const MAX_AT = 7_258_118_400_000;

export class AmountDto {
  @ApiProperty()
  quantity: number;

  @ApiProperty({ enum: UNITS })
  unit: Unit;
}

export class ShoppingItemDto {
  @ApiProperty()
  ingredientId: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: AISLES })
  aisle: Aisle;

  @ApiProperty()
  hasPhoto: boolean;

  @ApiProperty({
    type: [AmountDto],
    description: 'One amount per family of units; several when the units cannot be added.',
  })
  amounts: AmountDto[];

  @ApiProperty({ type: [String], description: 'Recipes the ingredient comes from.' })
  recipes: string[];

  @ApiProperty({ description: '"J’ai déjà": the item is in stock.' })
  inStock: boolean;

  @ApiProperty({ type: Number, nullable: true, description: 'Moment of the last stock check, ms.' })
  stockAt: number | null;

  @ApiProperty({ description: '"Au magasin": the item is taken.' })
  taken: boolean;

  @ApiProperty({ type: Number, nullable: true, description: 'Moment of the last taken check, ms.' })
  takenAt: number | null;
}

export class ShoppingListDto {
  @ApiProperty({ example: '2026-12-28', description: 'Monday of the week.' })
  weekStart: string;

  @ApiProperty({ type: [ShoppingItemDto] })
  items: ShoppingItemDto[];
}

export class CheckDto {
  @ApiProperty()
  @IsInt()
  @IsPositive()
  ingredientId: number;

  @ApiProperty({ enum: CHECK_KINDS })
  @IsIn(CHECK_KINDS)
  kind: CheckKind;

  @ApiProperty()
  @IsBoolean()
  checked: boolean;

  @ApiProperty({ description: 'Moment of the gesture on the device, in ms since 1970.' })
  @IsInt()
  @IsPositive()
  @Max(MAX_AT)
  at: number;
}

export class ChecksDto {
  @ApiProperty({ type: [CheckDto] })
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CheckDto)
  checks: CheckDto[];
}

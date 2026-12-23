import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Household } from '../auth/household.entity.js';
import { Recipe } from '../recipes/recipe.entity.js';
import { MenuController } from './menu.controller.js';
import { MenuService } from './menu.service.js';
import { MenuExtra, MenuSlot } from './menu-slot.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([MenuSlot, MenuExtra, Recipe, Household])],
  controllers: [MenuController],
  providers: [MenuService],
})
export class MenuModule {}

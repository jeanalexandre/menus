import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MenuExtra, MenuSlot } from '../menu/menu-slot.entity.js';
import { Recipe } from '../recipes/recipe.entity.js';
import { ShoppingCheck } from './shopping-check.entity.js';
import { ShoppingController } from './shopping.controller.js';
import { ShoppingService } from './shopping.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([MenuSlot, MenuExtra, Recipe, ShoppingCheck])],
  controllers: [ShoppingController],
  providers: [ShoppingService],
})
export class ShoppingModule {}

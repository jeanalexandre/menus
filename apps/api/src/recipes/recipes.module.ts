import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { loadConfig } from '../config.js';
import { PhotoStore } from '../photos/photo-store.js';
import { Ingredient } from './ingredient.entity.js';
import { IngredientsController } from './ingredients.controller.js';
import { IngredientsService } from './ingredients.service.js';
import { Recipe, RecipeLine } from './recipe.entity.js';
import { RecipesController } from './recipes.controller.js';
import { RecipesService } from './recipes.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Recipe, RecipeLine, Ingredient])],
  controllers: [RecipesController, IngredientsController],
  providers: [
    RecipesService,
    IngredientsService,
    { provide: PhotoStore, useFactory: () => new PhotoStore(loadConfig().photosDir) },
  ],
})
export class RecipesModule {}

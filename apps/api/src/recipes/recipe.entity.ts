import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Ingredient } from './ingredient.entity.js';

@Entity({ name: 'recipe_lines' })
export class RecipeLine {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'recipe_id', type: 'integer' })
  recipeId: number;

  @ManyToOne(() => Recipe, (recipe) => recipe.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipe_id' })
  recipe: Relation<Recipe>;

  @Column({ type: 'integer' })
  position: number;

  @Column({ name: 'ingredient_id', type: 'integer' })
  ingredientId: number;

  @ManyToOne(() => Ingredient, { eager: true })
  @JoinColumn({ name: 'ingredient_id' })
  ingredient: Ingredient;

  @Column({
    type: 'numeric',
    transformer: { to: (value: number) => value, from: (value: string) => Number(value) },
  })
  quantity: number;

  @Column({ type: 'text' })
  unit: string;
}

@Entity({ name: 'recipes' })
export class Recipe {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'household_id', type: 'integer' })
  householdId: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  type: string;

  @Column({ type: 'boolean' })
  quick: boolean;

  @Column({ type: 'boolean' })
  freezable: boolean;

  @Column({ type: 'integer' })
  servings: number;

  @Column({ type: 'text' })
  instructions: string;

  @Column({ type: 'text', nullable: true })
  protein: string | null;

  @Column({ type: 'text', nullable: true })
  starch: string | null;

  /** `private` for now; sharing between households is not offered. */
  @Column({ type: 'text', default: 'private' })
  visibility: string;

  @Column({ name: 'has_photo', type: 'boolean', default: false })
  hasPhoto: boolean;

  @OneToMany(() => RecipeLine, (line) => line.recipe, {
    cascade: true,
    eager: true,
    orphanedRowAction: 'delete',
  })
  lines: RecipeLine[];
}

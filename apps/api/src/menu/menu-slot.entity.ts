import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'menu_slots' })
export class MenuSlot {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'household_id', type: 'integer' })
  householdId: number;

  /** Monday of the week, `YYYY-MM-DD`. */
  @Column({ name: 'week_start', type: 'date' })
  weekStart: string;

  @Column({ type: 'smallint' })
  day: number;

  @Column({ type: 'text' })
  meal: string;

  @Column({ type: 'boolean' })
  active: boolean;

  @Column({ name: 'recipe_id', type: 'integer', nullable: true })
  recipeId: number | null;

  @Column({ type: 'integer', nullable: true })
  servings: number | null;

  @Column({ type: 'smallint', nullable: true })
  part: number | null;
}

@Entity({ name: 'menu_extras' })
export class MenuExtra {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'household_id', type: 'integer' })
  householdId: number;

  @Column({ name: 'week_start', type: 'date' })
  weekStart: string;

  @Column({ name: 'recipe_id', type: 'integer' })
  recipeId: number;

  @Column({ type: 'integer' })
  servings: number;
}

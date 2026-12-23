import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'shopping_checks' })
export class ShoppingCheck {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'household_id', type: 'integer' })
  householdId: number;

  /** Monday of the week, `YYYY-MM-DD`. */
  @Column({ name: 'week_start', type: 'date' })
  weekStart: string;

  @Column({ name: 'ingredient_id', type: 'integer' })
  ingredientId: number;

  /** `stock` or `taken`. */
  @Column({ type: 'text' })
  kind: string;

  @Column({ type: 'boolean' })
  checked: boolean;

  @Column({ name: 'checked_at', type: 'timestamptz' })
  checkedAt: Date;
}

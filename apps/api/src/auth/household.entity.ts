import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'households' })
export class Household {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'created_at', type: 'timestamptz', insert: false, update: false })
  createdAt: Date;

  /** Fewest quick plats wanted in a week's menu. */
  @Column({ name: 'min_quick', type: 'integer', default: 2 })
  minQuick: number;

  /** Fewest freezable plats wanted in a week's menu. */
  @Column({ name: 'min_freezable', type: 'integer', default: 2 })
  minFreezable: number;
}

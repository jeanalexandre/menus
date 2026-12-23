import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Shared by every household. */
@Entity({ name: 'ingredients' })
export class Ingredient {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'name_key', type: 'text', unique: true })
  nameKey: string;

  @Column({ type: 'text' })
  aisle: string;

  @Column({ name: 'has_photo', type: 'boolean', default: false })
  hasPhoto: boolean;
}

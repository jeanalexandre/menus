import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'households' })
export class Household {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'created_at', type: 'timestamptz', insert: false, update: false })
  createdAt: Date;
}

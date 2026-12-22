import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'greetings' })
export class Greeting {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  message: string;
}

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Greeting } from './greeting.entity.js';

@Injectable()
export class GreetingsService {
  constructor(@InjectRepository(Greeting) private readonly repository: Repository<Greeting>) {}

  findAll(): Promise<Greeting[]> {
    return this.repository.find({ order: { id: 'ASC' } });
  }
}

import { Inject, Injectable, Optional, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { DataSource, Repository } from 'typeorm';
import { loadAuthConfig, type AuthConfig } from './auth.config.js';
import { Household } from './household.entity.js';
import { User } from './user.entity.js';

/** Creates the household account at first start. An existing account is left untouched. */
@Injectable()
export class AuthBootstrapService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Optional() @Inject('AUTH_CONFIG') private readonly config: () => AuthConfig = loadAuthConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const { username, password } = this.config();
    if (await this.users.existsBy({ username })) return;
    const passwordHash = await argon2.hash(password);
    await this.dataSource.transaction(async (manager) => {
      const household = await manager.save(Household, new Household());
      await manager.save(User, { username, passwordHash, householdId: household.id });
    });
  }
}

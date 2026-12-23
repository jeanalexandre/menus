import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { loadConfig } from './config.js';
import { AuthModule } from './auth/auth.module.js';
import { Household } from './auth/household.entity.js';
import { User } from './auth/user.entity.js';
import { Greeting } from './greetings/greeting.entity.js';
import { GreetingsModule } from './greetings/greetings.module.js';
import { Ingredient } from './recipes/ingredient.entity.js';
import { MenuModule } from './menu/menu.module.js';
import { MenuExtra, MenuSlot } from './menu/menu-slot.entity.js';
import { Recipe, RecipeLine } from './recipes/recipe.entity.js';
import { RecipesModule } from './recipes/recipes.module.js';
import { ShoppingCheck } from './shopping/shopping-check.entity.js';
import { ShoppingModule } from './shopping/shopping.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    // pino writes one JSON object per line on stdout.
    LoggerModule.forRoot({
      pinoHttp: {
        autoLogging: { ignore: (req) => req.url === '/api/health' },
        // Never log the session cookie.
        redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
      },
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres' as const,
        ...loadConfig().db,
        entities: [
          Greeting,
          Household,
          User,
          Ingredient,
          Recipe,
          RecipeLine,
          MenuSlot,
          MenuExtra,
          ShoppingCheck,
        ],
        // The schema belongs to the Flyway migrations, never to the ORM.
        synchronize: false,
      }),
    }),
    AuthModule,
    GreetingsModule,
    RecipesModule,
    MenuModule,
    ShoppingModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

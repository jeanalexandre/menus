import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { loadConfig } from './config.js';
import { Greeting } from './greetings/greeting.entity.js';
import { GreetingsModule } from './greetings/greetings.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    // pino writes one JSON object per line on stdout.
    LoggerModule.forRoot({
      pinoHttp: { autoLogging: { ignore: (req) => req.url === '/api/health' } },
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres' as const,
        ...loadConfig().db,
        entities: [Greeting],
        // The schema belongs to the Flyway migrations, never to the ORM.
        synchronize: false,
      }),
    }),
    GreetingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

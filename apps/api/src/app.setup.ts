import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from 'nestjs-pino';
import type { Config } from './config.js';
import { ProblemDetailsFilter } from './http/problem-details.filter.js';

export function configureApp(
  app: NestExpressApplication,
  config: Pick<Config, 'corsOrigins' | 'webDist'>,
): void {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  // No origin is allowed unless CORS_ORIGINS lists it: the web app is served by the API itself.
  app.enableCors({ origin: config.corsOrigins });
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

  const { webDist } = config;
  if (webDist && existsSync(webDist)) {
    app.use(express.static(webDist));
    // Single-page app: any other GET that is not the API serves the shell.
    app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(join(webDist, 'index.html'));
    });
  }
}

export function buildOpenApiDocument(app: NestExpressApplication): OpenAPIObject {
  const options = new DocumentBuilder().setTitle('menus').setVersion('0.0.0').build();
  return SwaggerModule.createDocument(app, options);
}

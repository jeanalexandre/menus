import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument } from './app.setup.js';

/** Writes the OpenAPI document to the path given as argument. Needs no database: providers are not instantiated. */
async function generate(output: string): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    preview: true,
    logger: false,
  });
  app.setGlobalPrefix('api');
  const document = buildOpenApiDocument(app);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
}

const output = process.argv[2];
if (!output) throw new Error('Usage: node openapi.js <output.json>');
await generate(output);

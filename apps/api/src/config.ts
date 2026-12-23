export interface Config {
  port: number;
  corsOrigins: string[];
  webDist: string | undefined;
  photosDir: string;
  db: { host: string; port: number; database: string; username: string; password: string };
}

type Env = Record<string, string | undefined>;

const REQUIRED = ['DB_NAME', 'DB_USER', 'DB_PASSWORD'] as const;

export function loadConfig(env: Env = process.env): Config {
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variable(s): ${missing.join(', ')}`);
  }
  return {
    port: Number(env.API_PORT ?? 3000),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    webDist: env.WEB_DIST || undefined,
    photosDir: env.PHOTOS_DIR || '/data/photos',
    db: {
      host: env.DB_HOST ?? 'localhost',
      port: Number(env.DB_PORT ?? 5432),
      database: env.DB_NAME!,
      username: env.DB_USER!,
      password: env.DB_PASSWORD!,
    },
  };
}

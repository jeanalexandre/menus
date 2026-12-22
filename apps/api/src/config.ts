export interface Config {
  port: number;
  corsOrigins: string[];
  webDist: string | undefined;
  db: { host: string; port: number; database: string; username: string; password: string };
}

type Env = Record<string, string | undefined>;

function required(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export function loadConfig(env: Env = process.env): Config {
  return {
    port: Number(env.API_PORT ?? 3000),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    webDist: env.WEB_DIST || undefined,
    db: {
      host: env.DB_HOST ?? 'localhost',
      port: Number(env.DB_PORT ?? 5432),
      database: required(env, 'DB_NAME'),
      username: required(env, 'DB_USER'),
      password: required(env, 'DB_PASSWORD'),
    },
  };
}

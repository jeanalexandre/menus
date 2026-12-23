export interface AuthConfig {
  username: string;
  password: string;
}

type Env = Record<string, string | undefined>;

/** The shared household account, created at first start from the environment. */
export function loadAuthConfig(env: Env = process.env): AuthConfig {
  const username = env.AUTH_USERNAME;
  const password = env.AUTH_PASSWORD;
  if (!username) throw new Error('Missing environment variable AUTH_USERNAME');
  if (!password) throw new Error('Missing environment variable AUTH_PASSWORD');
  return { username, password };
}

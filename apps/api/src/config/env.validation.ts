export interface EnvironmentConfig {
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  PORT: number;
  CORS_ORIGIN: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentConfig {
  const databaseUrl = String(config.DATABASE_URL ?? '').trim();
  if (!databaseUrl) {
    throw new Error('Environment validation error: DATABASE_URL is required.');
  }

  const jwtSecret = String(config.JWT_SECRET ?? '').trim();
  if (jwtSecret.length < 16) {
    throw new Error(
      'Environment validation error: JWT_SECRET must be at least 16 characters.',
    );
  }

  const rawPort = config.PORT ?? '3001';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Environment validation error: invalid PORT "${rawPort}".`);
  }

  const jwtExpiresIn = String(config.JWT_EXPIRES_IN ?? '7d').trim() || '7d';
  const corsOrigin =
    String(config.CORS_ORIGIN ?? 'http://localhost:4200').trim() ||
    'http://localhost:4200';

  return {
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: jwtExpiresIn,
    PORT: port,
    CORS_ORIGIN: corsOrigin,
  };
}

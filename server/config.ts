import { resolve } from 'node:path';

export interface BffConfig {
  /** Base URL of schedulify-api. */
  readonly apiUrl: URL;
  /** The only origin allowed to send state-changing requests. */
  readonly appOrigin: string;
  readonly secureCookie: boolean;
  /** Directory with the built SPA, or null when another server delivers it (development). */
  readonly staticDir: string | null;
  readonly timeoutMs: number;
}

export interface ServerConfig extends BffConfig {
  readonly host: string;
  readonly port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv): ServerConfig {
  const isProduction = env['NODE_ENV'] === 'production';
  const appOrigin = env['APP_ORIGIN'] ?? (isProduction ? undefined : 'http://localhost:4200');

  if (appOrigin === undefined) {
    throw new Error('APP_ORIGIN is required in production.');
  }

  return {
    apiUrl: new URL(env['API_URL'] ?? 'http://localhost:8000'),
    appOrigin: new URL(appOrigin).origin,
    secureCookie: isProduction,
    staticDir: isProduction ? resolve(env['STATIC_DIR'] ?? 'dist/schedulify-web/browser') : null,
    timeoutMs: 15_000,
    host: env['HOST'] ?? '127.0.0.1',
    port: Number(env['PORT'] ?? 4000),
  };
}

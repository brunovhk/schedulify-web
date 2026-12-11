import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { BffConfig } from './config.ts';
import { expiredTokenCookie, readTokenCookie, tokenCookie } from './cookie.ts';
import {
  isRecord,
  parseJson,
  PayloadTooLargeError,
  readBody,
  sendEmpty,
  sendJson,
} from './http.ts';
import { serveStatic } from './static.ts';

const LOGIN_PATH = '/api/auth/login';
const LOGOUT_PATH = '/api/auth/logout';

/**
 * Only canonical lowercase paths are proxied. This rules out encoded or doubled-slash
 * variants of the login route that would hand the raw token to the browser.
 */
const API_PATH = /^\/api(\/[a-z0-9_-]+)+$/;
const SAFE_METHODS = new Set(['GET', 'HEAD']);
const ALLOWED_METHODS = new Set([...SAFE_METHODS, 'POST', 'PUT', 'PATCH', 'DELETE']);

interface UpstreamRequest {
  readonly method: string;
  readonly target: string;
  readonly token: string | null;
  readonly body?: Buffer | string;
  readonly contentType?: string | undefined;
}

interface IssuedToken {
  readonly accessToken: string;
  readonly expiresAt: string | null;
  readonly user: Record<string, unknown>;
}

export function createBff(config: BffConfig): Server {
  return createServer((request, response) => {
    handle(config, request, response).catch((error: unknown) => {
      if (error instanceof PayloadTooLargeError) {
        sendJson(response, 413, { message: 'The request body is too large.' });
        return;
      }

      console.error(error);

      if (response.headersSent) {
        response.destroy();
      } else {
        sendJson(response, 502, { message: 'The API is unavailable.' });
      }
    });
  });
}

async function handle(
  config: BffConfig,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const method = request.method ?? 'GET';
  const url = request.url ?? '/';
  const queryStart = url.indexOf('?');
  const path = queryStart === -1 ? url : url.slice(0, queryStart);
  const query = queryStart === -1 ? '' : url.slice(queryStart);

  if (!path.startsWith('/api')) {
    if (config.staticDir !== null && SAFE_METHODS.has(method)) {
      await serveStatic(config.staticDir, path, response);
    } else {
      sendJson(response, 404, { message: 'Not found.' });
    }
    return;
  }

  if (!API_PATH.test(path)) {
    sendJson(response, 404, { message: 'Not found.' });
    return;
  }

  if (!ALLOWED_METHODS.has(method)) {
    sendJson(response, 405, { message: 'Method not allowed.' });
    return;
  }

  // SameSite alone is not enough: other ports on the same host count as the same site.
  if (!SAFE_METHODS.has(method) && request.headers.origin !== config.appOrigin) {
    sendJson(response, 403, { message: 'Cross-origin request blocked.' });
    return;
  }

  const token = readTokenCookie(request.headers.cookie);

  if (method === 'POST' && path === LOGIN_PATH) {
    await login(config, request, response);
  } else if (method === 'POST' && path === LOGOUT_PATH) {
    await logout(config, response, token);
  } else {
    await proxy(config, response, {
      method,
      target: path + query,
      token,
      contentType: request.headers['content-type'],
      ...(SAFE_METHODS.has(method) ? {} : { body: await readBody(request) }),
    });
  }
}

function callApi(config: BffConfig, upstream: UpstreamRequest): Promise<Response> {
  const headers = new Headers({ accept: 'application/json' });

  if (upstream.token !== null) {
    headers.set('authorization', `Bearer ${upstream.token}`);
  }
  if (upstream.contentType !== undefined) {
    headers.set('content-type', upstream.contentType);
  }

  return fetch(config.apiUrl.href.replace(/\/$/, '') + upstream.target, {
    method: upstream.method,
    headers,
    body: upstream.body?.toString(),
    redirect: 'manual',
    signal: AbortSignal.timeout(config.timeoutMs),
  });
}

async function relay(upstream: Response, response: ServerResponse): Promise<void> {
  const body = Buffer.from(await upstream.arrayBuffer());

  response.statusCode = upstream.status;
  response.setHeader('cache-control', 'no-store');
  for (const name of ['content-type', 'retry-after']) {
    const value = upstream.headers.get(name);
    if (value !== null) {
      response.setHeader(name, value);
    }
  }
  response.end(body);
}

async function proxy(
  config: BffConfig,
  response: ServerResponse,
  upstreamRequest: UpstreamRequest,
): Promise<void> {
  const upstream = await callApi(config, upstreamRequest);

  if (upstream.status === 401 && upstreamRequest.token !== null) {
    response.setHeader('set-cookie', expiredTokenCookie(config.secureCookie));
  }

  await relay(upstream, response);
}

async function login(
  config: BffConfig,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const credentials = parseJson((await readBody(request)).toString());

  if (!isRecord(credentials)) {
    sendJson(response, 400, { message: 'A JSON object is required.' });
    return;
  }

  const upstream = await callApi(config, {
    method: 'POST',
    target: LOGIN_PATH,
    token: null,
    contentType: 'application/json',
    body: JSON.stringify({
      email: credentials['email'],
      password: credentials['password'],
      // The API revokes older tokens of the same device, so each login gets its own name.
      device_name: `schedulify-web:${randomUUID()}`,
    }),
  });

  if (upstream.status >= 400) {
    await relay(upstream, response);
    return;
  }

  const issued = parseIssuedToken(await upstream.text());

  if (issued === null) {
    sendJson(response, 502, { message: 'The API returned an unexpected response.' });
    return;
  }

  response.setHeader(
    'set-cookie',
    tokenCookie(issued.accessToken, issued.expiresAt, config.secureCookie),
  );
  sendJson(response, 200, { data: issued.user });
}

function parseIssuedToken(text: string): IssuedToken | null {
  const payload = parseJson(text);
  const data = isRecord(payload) ? payload['data'] : undefined;

  if (!isRecord(data)) {
    return null;
  }

  const { access_token: accessToken, expires_at: expiresAt, user } = data;

  if (
    typeof accessToken !== 'string' ||
    !(typeof expiresAt === 'string' || expiresAt === null) ||
    !isRecord(user)
  ) {
    return null;
  }

  return { accessToken, expiresAt, user };
}

/** The browser is always signed out, even when the API cannot revoke the token. */
async function logout(
  config: BffConfig,
  response: ServerResponse,
  token: string | null,
): Promise<void> {
  response.setHeader('set-cookie', expiredTokenCookie(config.secureCookie));

  if (token === null) {
    sendEmpty(response, 204);
    return;
  }

  const upstream = await callApi(config, { method: 'POST', target: LOGOUT_PATH, token });

  if (upstream.ok || upstream.status === 401) {
    sendEmpty(response, 204);
  } else {
    await relay(upstream, response);
  }
}

import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createBff } from './bff.ts';
import type { BffConfig } from './config.ts';

const APP_ORIGIN = 'http://app.test';
const USER = { id: 1, name: 'Demo Admin', role: 'admin' };

interface Received {
  readonly method: string;
  readonly url: string;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

interface Reply {
  readonly status: number;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

let received: Received[] = [];
let upstreamStatus = 200;
let upstreamBody: unknown = {};

const api = createServer((incoming, response) => {
  let body = '';
  incoming.on('data', (chunk: Buffer) => (body += chunk.toString()));
  incoming.on('end', () => {
    received.push({
      method: incoming.method ?? '',
      url: incoming.url ?? '',
      headers: incoming.headers,
      body,
    });
    response.writeHead(upstreamStatus, { 'content-type': 'application/json', 'retry-after': '30' });
    response.end(upstreamStatus === 204 ? undefined : JSON.stringify(upstreamBody));
  });
});

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
}

/** Uses node:http so that paths reach the server without being normalised. */
function send(
  port: number,
  path: string,
  options: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      { host: '127.0.0.1', port, path, method: options.method, headers: options.headers },
      (response) => {
        let body = '';
        response.on('data', (chunk: Buffer) => (body += chunk.toString()));
        response.on('end', () => {
          resolve({ status: response.statusCode ?? 0, headers: response.headers, body });
        });
      },
    );
    outgoing.on('error', reject);
    outgoing.end(options.body);
  });
}

function cookieOf(reply: Reply): string {
  return reply.headers['set-cookie']?.[0] ?? '';
}

describe('BFF', () => {
  let port: number;
  let config: BffConfig;
  let bff: Server;
  let staticDir: string;
  const fromApp = { origin: APP_ORIGIN, 'content-type': 'application/json' };

  before(async () => {
    staticDir = await mkdtemp(join(tmpdir(), 'bff-static-'));
    await writeFile(join(staticDir, 'index.html'), '<p>index</p>');
    await writeFile(join(staticDir, 'main.js'), 'main');

    config = {
      apiUrl: new URL(`http://127.0.0.1:${String(await listen(api))}`),
      appOrigin: APP_ORIGIN,
      secureCookie: true,
      staticDir,
      timeoutMs: 2000,
    };
    bff = createBff(config);
    port = await listen(bff);
  });

  after(async () => {
    bff.close();
    api.close();
    await rm(staticDir, { recursive: true });
  });

  beforeEach(() => {
    received = [];
    upstreamStatus = 200;
    upstreamBody = {};
  });

  describe('login', () => {
    const login = (): Promise<Reply> =>
      send(port, '/api/auth/login', {
        method: 'POST',
        headers: fromApp,
        body: JSON.stringify({ email: 'a@b.test', password: 'secret', device_name: 'mine' }),
      });

    it('keeps the token in a hardened cookie and returns only the user', async () => {
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
      upstreamBody = { data: { access_token: '1|abc', expires_at: expiresAt, user: USER } };

      const reply = await login();

      assert.equal(reply.status, 200);
      assert.deepEqual(JSON.parse(reply.body), { data: USER });
      assert.match(
        cookieOf(reply),
        /^schedulify_token=1%7Cabc; HttpOnly; SameSite=Strict; Path=\/api; Secure; Max-Age=\d+$/,
      );
    });

    it('names every device uniquely', async () => {
      upstreamBody = { data: { access_token: '1|abc', expires_at: null, user: USER } };

      await login();
      await login();

      const names = received.map(
        (entry) => (JSON.parse(entry.body) as { device_name: string }).device_name,
      );
      assert.equal(new Set(names).size, 2);
      assert.ok(names.every((name) => name.startsWith('schedulify-web:')));
    });

    it('relays errors without setting a cookie', async () => {
      upstreamStatus = 429;

      const reply = await login();

      assert.equal(reply.status, 429);
      assert.equal(reply.headers['retry-after'], '30');
      assert.equal(reply.headers['set-cookie'], undefined);
    });

    it('rejects an unexpected success payload', async () => {
      upstreamBody = { data: { access_token: '1|abc' } };

      const reply = await login();

      assert.equal(reply.status, 502);
      assert.ok(!reply.body.includes('1|abc'));
    });
  });

  describe('proxy', () => {
    it('adds the bearer token and drops the credentials sent by the browser', async () => {
      await send(port, '/api/clients?search=ann', {
        headers: { cookie: 'schedulify_token=1%7Cabc; other=1', authorization: 'Bearer forged' },
      });

      assert.equal(received[0]?.url, '/api/clients?search=ann');
      assert.equal(received[0].headers.authorization, 'Bearer 1|abc');
      assert.equal(received[0].headers.cookie, undefined);
    });

    it('forwards the body of state-changing requests', async () => {
      await send(port, '/api/clients/3', { method: 'PATCH', headers: fromApp, body: '{"a":1}' });

      assert.equal(received[0]?.method, 'PATCH');
      assert.equal(received[0].body, '{"a":1}');
    });

    it('clears the cookie when the API rejects the token', async () => {
      upstreamStatus = 401;

      const reply = await send(port, '/api/auth/me', {
        headers: { cookie: 'schedulify_token=1%7Cabc' },
      });

      assert.equal(reply.status, 401);
      assert.match(cookieOf(reply), /Max-Age=0/);
    });

    for (const origin of [undefined, 'http://localhost:3000']) {
      it(`blocks writes from origin ${String(origin)}`, async () => {
        const reply = await send(port, '/api/clients', {
          method: 'POST',
          headers: origin === undefined ? {} : { origin },
        });

        assert.equal(reply.status, 403);
        assert.equal(received.length, 0);
      });
    }

    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      it(`blocks ${method} from another origin, a null origin and a near-miss`, async () => {
        for (const origin of ['null', `${APP_ORIGIN}.evil.test`, `${APP_ORIGIN}/`]) {
          const reply = await send(port, '/api/clients/3', { method, headers: { origin } });

          assert.equal(reply.status, 403, `origin ${origin}`);
        }
        assert.equal(received.length, 0);
      });

      it(`lets ${method} through from the application's origin`, async () => {
        const reply = await send(port, '/api/clients/3', { method, headers: fromApp });

        assert.equal(reply.status, 200);
        assert.equal(received[0]?.method, method);
      });
    }

    it('lets reads through without an origin, as browsers omit it on same-origin reads', async () => {
      const reply = await send(port, '/api/clients');

      assert.equal(reply.status, 200);
      assert.equal(received.length, 1);
    });

    it('refuses methods the API does not use', async () => {
      for (const method of ['OPTIONS', 'TRACE']) {
        const reply = await send(port, '/api/clients', { method, headers: fromApp });

        assert.equal(reply.status, 405, method);
      }
      assert.equal(received.length, 0);
    });

    it('does not follow redirects sent by the API', async () => {
      upstreamStatus = 302;

      const reply = await send(port, '/api/clients');

      assert.equal(reply.status, 302);
      assert.equal(reply.headers.location, undefined);
    });

    for (const path of [
      '/api//auth/login',
      '/api/auth/login/',
      '/api/auth/%6cogin',
      '/api/Auth/Login',
      '/api/x/../auth/login',
      '/apix',
    ]) {
      it(`does not proxy the non-canonical path ${path}`, async () => {
        const reply = await send(port, path, { method: 'POST', headers: fromApp });

        assert.equal(reply.status, 404);
        assert.equal(received.length, 0);
      });
    }

    it('refuses oversized bodies', async () => {
      const reply = await send(port, '/api/clients', {
        method: 'POST',
        headers: fromApp,
        body: 'x'.repeat(1024 * 1024 + 1),
      });

      assert.equal(reply.status, 413);
      assert.equal(received.length, 0);
    });

    it('answers 502 when the API is unreachable', async (context) => {
      context.mock.method(console, 'error', () => undefined);
      const orphan = createBff({ ...config, apiUrl: new URL('http://127.0.0.1:1') });

      const reply = await send(await listen(orphan), '/api/auth/me');
      orphan.close();

      assert.equal(reply.status, 502);
    });
  });

  describe('logout', () => {
    it('revokes the token and clears the cookie', async () => {
      upstreamStatus = 204;

      const reply = await send(port, '/api/auth/logout', {
        method: 'POST',
        headers: { ...fromApp, cookie: 'schedulify_token=1%7Cabc' },
      });

      assert.equal(reply.status, 204);
      assert.equal(received[0]?.headers.authorization, 'Bearer 1|abc');
      assert.match(cookieOf(reply), /Max-Age=0/);
    });

    it('succeeds without a session', async () => {
      const reply = await send(port, '/api/auth/logout', { method: 'POST', headers: fromApp });

      assert.equal(reply.status, 204);
      assert.equal(received.length, 0);
    });
  });

  describe('static files', () => {
    it('serves assets and falls back to the index for app routes', async () => {
      assert.equal((await send(port, '/main.js')).body, 'main');
      assert.equal((await send(port, '/dashboard')).body, '<p>index</p>');
    });

    it('never leaves the static directory', async () => {
      const reply = await send(port, '/..%2f..%2f..%2fetc%2fpasswd');

      assert.equal(reply.body, '<p>index</p>');
    });
  });
});

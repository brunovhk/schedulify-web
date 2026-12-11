import { readFile } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import { extname, join, sep } from 'node:path';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** Serves the built SPA, falling back to index.html for client-side routes. */
export async function serveStatic(
  root: string,
  path: string,
  response: ServerResponse,
): Promise<void> {
  const file = join(root, safeDecode(path));
  const asset = file.startsWith(root + sep) ? await readIfFile(file) : null;
  const body = asset ?? (await readFile(join(root, 'index.html')));
  const type = asset === null ? '.html' : extname(file);

  response.writeHead(200, {
    'content-type': CONTENT_TYPES[type] ?? 'application/octet-stream',
    'cache-control': type === '.html' ? 'no-cache' : 'public, max-age=3600',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'same-origin',
  });
  response.end(body);
}

function safeDecode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return '';
  }
}

async function readIfFile(file: string): Promise<Buffer | null> {
  try {
    return await readFile(file);
  } catch {
    return null;
  }
}

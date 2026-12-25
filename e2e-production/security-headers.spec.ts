import { connect } from 'node:net';
import { test, expect, APIRequestContext } from '@playwright/test';

/** The exact policy the image must send. Changing nginx config means changing this too. */
const EXPECTED_CSP: Record<string, string> = {
  'default-src': "'self'",
  'script-src': "'self'",
  'style-src': "'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  'font-src': "'self' https://cdn.jsdelivr.net data:",
  'img-src': "'self' https: data: blob:",
  'connect-src': "'self'",
  'object-src': "'none'",
  'frame-ancestors': "'none'",
  'base-uri': "'self'",
  'form-action': "'self'",
};

const EXPECTED_HEADERS: Record<string, string> = {
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'cross-origin-opener-policy': 'same-origin',
};

function parseCsp(policy: string): Record<string, string> {
  return Object.fromEntries(
    policy
      .split(';')
      .map(directive => directive.trim())
      .filter(Boolean)
      .map(directive => {
        const [name, ...sources] = directive.split(/\s+/);
        return [name, sources.join(' ')];
      })
  );
}

function expectSecurityHeaders(headers: Record<string, string>): void {
  expect(parseCsp(headers['content-security-policy'] ?? '')).toEqual(EXPECTED_CSP);
  expect(headers).toMatchObject(EXPECTED_HEADERS);
  expect(headers['server'] ?? '').not.toMatch(/\d/);
}

async function builtAssets(request: APIRequestContext): Promise<string[]> {
  const html = await (await request.get('/')).text();
  return [...html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))"/g)].map(match => `/${match[1]}`);
}

test.describe('Security headers of the production image', () => {
  for (const path of ['/', '/index.html', '/home', '/users/1/edit', '/favicon.ico']) {
    test(`200 ${path}`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      expectSecurityHeaders(response.headers());
      expect(response.headers()['cache-control']).toBe('no-cache');
    });
  }

  test('200 on every built script and stylesheet, cached as immutable', async ({ request }) => {
    const assets = await builtAssets(request);
    expect(assets.some(path => path.endsWith('.js'))).toBe(true);
    expect(assets.some(path => path.endsWith('.css'))).toBe(true);

    for (const path of assets) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expectSecurityHeaders(response.headers());
      expect(response.headers()['cache-control'], path).toContain('immutable');
    }
  });

  test('304 on a revalidated page', async ({ request }) => {
    const etag = (await request.get('/')).headers()['etag'];
    const response = await request.get('/', { headers: { 'If-None-Match': etag } });
    expect(response.status()).toBe(304);
    expectSecurityHeaders(response.headers());
  });

  for (const path of ['/missing-ABCDEFGH.js', '/missing.png', '/api/users']) {
    test(`404 ${path}`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
      expectSecurityHeaders(response.headers());
      expect(response.headers()['cache-control']).toBe('no-cache');
    });
  }

  test('405 on a method the server does not accept', async ({ request }) => {
    const response = await request.post('/index.html');
    expect(response.status()).toBe(405);
    expectSecurityHeaders(response.headers());
  });

  test('400 on a malformed request', async ({ baseURL }) => {
    const { hostname, port } = new URL(baseURL!);
    const raw = await new Promise<string>((resolve, reject) => {
      let received = '';
      const socket = connect(Number(port), hostname, () => socket.write('GET / HTTP/1.1\r\n\r\n'));
      socket.setTimeout(5000, () => socket.destroy(new Error('no response')));
      socket.on('data', chunk => (received += chunk.toString()));
      socket.on('end', () => resolve(received));
      socket.on('error', reject);
    });
    const [statusLine, ...lines] = raw.split('\r\n\r\n')[0].split('\r\n');
    expect(statusLine).toContain(' 400 ');
    expectSecurityHeaders(
      Object.fromEntries(
        lines.map(line => {
          const colon = line.indexOf(':');
          return [line.slice(0, colon).toLowerCase(), line.slice(colon + 1).trim()];
        })
      )
    );
  });
});

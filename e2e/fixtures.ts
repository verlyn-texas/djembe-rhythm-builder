import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { test as base, type BrowserContext } from '@playwright/test';

const BASE = '/djembe-rhythm-builder/';
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

/** Serves the build on a free port. (Vite allows only one preview server per project.) */
async function serveBuild() {
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const file = pathname.slice(BASE.length) || 'index.html';
    try {
      const content = await readFile(join('dist', file));
      response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}${BASE}` };
}

async function clearStorage(context: BrowserContext, url: string) {
  const page = await context.newPage();
  await page.goto(url);
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry('rhythms', { recursive: true }).catch(() => {});
  });
  await page.close();
}

/**
 * WebKit refuses OPFS in private sessions, which is what Playwright normally uses, so each
 * WebKit test gets a real profile. Those profiles still share OPFS for the same origin, so
 * each test also gets its own port, cleared before and after.
 */
export const test = base.extend({
  context: async ({ context, playwright, browserName }, use, info) => {
    if (browserName !== 'webkit') return use(context);
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = info.project.use;
    const { server, url } = await serveBuild();
    const profile = await mkdtemp(join(tmpdir(), 'djembe-e2e-'));
    const persistent = await playwright.webkit.launchPersistentContext(profile, {
      baseURL: url,
      viewport,
      userAgent,
      deviceScaleFactor,
      isMobile,
      hasTouch,
    });
    try {
      await clearStorage(persistent, url);
      await use(persistent);
      await clearStorage(persistent, url);
    } finally {
      await persistent.close();
      server.closeAllConnections();
      server.close();
      await rm(profile, { recursive: true, force: true });
    }
  },
});

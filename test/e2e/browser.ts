import { build } from 'esbuild';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';
import KASE from '../../src/cases/ghats-mail/case.json' with { type: 'json' };
import { DEFAULT_TIMING } from '../../src/blink/tuning.ts';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

export async function open(): Promise<{ browser: Browser; page(o?: BrowserContextOptions & { live?: boolean; hash?: string }): Promise<Page & { problems: string[] }>; close(): Promise<void> }> {
  const live = mkdtempSync(join(tmpdir(), 'eyewitless-test-'));
  cpSync('dist/web', live, { recursive: true });
  await build({ entryPoints: ['test/e2e/stand-in.ts'], bundle: true, outfile: join(live, 'page.js'), platform: 'browser', format: 'iife', define: { __VERSION__: '"test"', __REPO__: '""' }, logLevel: 'warning', allowOverwrite: true });
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const [, root, ...rest] = url.pathname.split('/');
    try {
      const file = join(root === 'live' ? live : 'dist/web', normalize(rest.join('/') || 'index.html'));
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
  return {
    browser,
    async page({ live: isLive, hash = '', ...options } = {}) {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...options });
      const page = Object.assign(await context.newPage(), { problems: [] as string[] });
      page.setDefaultTimeout(60_000);
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') page.problems.push(m.text()); });
      page.on('pageerror', (e) => page.problems.push(`${e.name}: ${e.message}\n${e.stack}`));
      await page.goto(`${base}/${isLive ? 'live' : 'web'}/${hash}`);
      return page;
    },
    async close() { await browser.close(); server.close(); rmSync(live, { recursive: true, force: true }); },
  };
}

export const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
/** Reads the session through a real download, exactly as a player would get it. */
export async function savedSession(p: Page) {
  const [d] = await Promise.all([p.waitForEvent('download'), btn(p, 'Save my session').click()]);
  const path = await d.path();
  return { path, session: JSON.parse(readFileSync(path, 'utf8')) };
}
/** Ends the story with whatever input the page takes. */
export async function until(p: Page, name: string, act: () => Promise<unknown>, gapMs = 740, tries = 60): Promise<void> {
  for (let i = 0; i < tries && !(await btn(p, name).isVisible()); i++) { await act(); await p.waitForTimeout(gapMs); }
  await btn(p, name).waitFor({ timeout: 5000 });
}

/** A session whose whole story happened in the blackout. Made up, for tests only. */
export const storyFile = (sourceKind: 'live' | 'simulated') => ({
  name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
    schema: 1, appVersion: 'test', sdkVersion: null, sourceKind, caseId: KASE.id, seed: 1, mode: 'natural',
    calibration: { openRef: 0.35, closedRef: 0.08, lookDown: 0.6, onsetLevel: 0.6 }, timing: DEFAULT_TIMING,
    samples: [[0, 0.3], [33, 0.3]], flags: [], blinks: [], blackout: KASE.beats.map((b) => b.n), pauses: [], answers: [], eyeTest: null,
  })),
});

/**
 * The real desktop app with the real SDK bridge, and Chromium's fake camera in place of a webcam.
 * With ONLINE=1 it also sends a made-up key to Presage and checks how the refusal is shown.
 */
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { btn, until } from './browser.ts';

const KEY = 'made-up-key-0123456789';

async function launch(t: TestContext, profile: string) {
  const env = { ...process.env } as Record<string, string>;
  delete env.SMARTSPECTRA_API_KEY;
  const args = ['.', `--user-data-dir=${profile}`, '--use-fake-device-for-media-stream'];
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await _electron.launch({ args, env });
  const child = app.process();
  let log = '';
  child.stdout!.on('data', (d) => { log += d; });
  child.stderr!.on('data', (d) => { log += d; });
  t.after(() => { child.kill(); }); // does nothing if it has already ended
  const page = await app.firstWindow();
  page.setDefaultTimeout(90_000);
  page.on('console', (m) => { log += `${m.text()}\n`; });
  return {
    page, log: () => log,
    /** Closes the window as a player would, and reports how the app ended. */
    async quit(): Promise<number | null> {
      const ended = new Promise<number | null>((r) => { child.once('exit', r); });
      await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0]?.close(); }).catch(() => {});
      // Node prints this once the app is over and only Playwright's debugger holds the process.
      let over = false;
      const watch = setInterval(() => { if (log.includes('Waiting for the debugger to disconnect')) { over = true; child.kill(); } }, 200);
      const stuck = setTimeout(() => child.kill(), 30_000);
      const code = await ended;
      clearTimeout(stuck);
      clearInterval(watch);
      return over ? 0 : code;
    },
  };
}
const temp = () => mkdtempSync(join(tmpdir(), 'eyewitless-app-'));
const clear = (d: string) => rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
const everyFile = (d: string): string[] => readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));

test('declining the camera still gives a whole game, and nothing about the player is written', async (t) => {
  const dir = temp();
  const { page, quit, log } = await launch(t, dir);
  await btn(page, 'Board the train').click();
  await btn(page, 'Turn on the camera').waitFor();
  assert.equal(await btn(page, 'Turn on the camera').isDisabled(), true);
  await btn(page, 'Play without a camera').click();
  await btn(page, 'Take your seat').click();
  await until(page, 'Give your statement', () => page.keyboard.press('Space'));
  // Things the page must not be able to do.
  assert.equal(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require), 'undefined');
  assert.equal(await page.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'open', (e) => e.name)), 'NotAllowedError');
  assert.equal(await page.evaluate(() => fetch('https://example.com').then(() => 'open', () => 'blocked')), 'blocked');
  assert.equal(await quit(), 0);
  assert.deepEqual(everyFile(dir).filter((f) => /session|presage-key|\.webm|\.mp4/i.test(f) && !/Session Storage|Sessions/.test(f)), []);
  assert.doesNotMatch(log(), /Uncaught|PAGE ERROR/);
  clear(dir);
});

test('a remembered key is encrypted on disk, never logged, and can be forgotten', { skip: process.platform === 'linux' && 'needs a keyring' }, async (t) => {
  const dir = temp();
  const first = await launch(t, dir);
  const save = (p: typeof first.page) => p.evaluate((k) => (window as unknown as { eyewitless: import('../../src/main/preload.ts').DesktopBridge }).eyewitless.keySave(k, true), KEY);
  assert.deepEqual(await save(first.page), { ok: true, persisted: true });
  assert.equal(await first.quit(), 0);
  const stored = readFileSync(join(dir, 'presage-key.bin'));
  assert.ok(!stored.includes(KEY));
  // Chromium and the virus scanner hold some files for a moment after the app ends.
  for (const f of everyFile(dir)) {
    for (let tries = 0; ; tries++) {
      try { assert.ok(!readFileSync(f).includes(KEY), `${f} holds the key`); break; } catch (e) {
        const { code } = e as { code?: string };
        if (code === 'ENOENT') break; // a temporary file, gone since the folder was listed
        if (code !== 'EBUSY' || tries > 40) throw e;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }
  const second = await launch(t, dir);
  await btn(second.page, 'Board the train').click();
  await second.page.getByText('saved on this computer, encrypted by Windows').waitFor();
  await btn(second.page, 'Forget key').click();
  await second.page.getByLabel('Your Presage key').waitFor();
  assert.equal(await second.quit(), 0);
  assert.equal(everyFile(dir).some((f) => f.endsWith('presage-key.bin')), false);
  assert.ok(!(first.log() + second.log()).includes(KEY));
  clear(dir);
});

test('a refused key is explained, and the app still closes cleanly', { skip: !process.env.ONLINE && 'set ONLINE=1 to contact Presage' }, async (t) => {
  const dir = temp();
  const { page, quit, log } = await launch(t, dir);
  await btn(page, 'Board the train').click();
  await page.getByLabel('Your Presage key').fill(KEY);
  await page.getByLabel('I am 18 or over.').check();
  await page.getByLabel(/I agree to this use/).check();
  await btn(page, 'Turn on the camera').click();
  // Chromium's fake camera sometimes crashes on Windows. The player must be told about that too.
  const heading = page.getByRole('heading', { name: /did not accept that key|The camera stopped/ });
  await heading.waitFor({ timeout: 45_000 });
  console.log('shown to the player:', await heading.innerText());
  await btn(page, 'Play without a camera').click();
  await btn(page, 'Take your seat').waitFor();
  assert.equal(await quit(), 0);
  assert.ok(!log().includes(KEY), 'the key is never logged');
  clear(dir);
});

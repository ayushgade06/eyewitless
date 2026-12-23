/** The live screens, driven by a made-up eye. This does not test the SDK, a camera or a real blink. */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { btn, open, savedSession, storyFile } from './browser.ts';

let site: Awaited<ReturnType<typeof open>>;
before(async () => { site = await open(); });
after(() => site.close());

type Eye = { gaze: number; face: boolean; auto: number; blinkAt: number; running: number; drain: number; blink(slow?: boolean): void; fail(): void };
const eye = (p: Page, f: (e: Eye) => unknown) => p.evaluate(`(${f})(window.eye)`);

/** Polls from outside: the page's content policy forbids evaluating code inside it. */
async function becomes(p: Page, expression: string, ms = 5000): Promise<void> {
  for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(100)) if (await p.evaluate(expression)) return;
  assert.fail(`never became true: ${expression}`);
}

async function board(p: Page): Promise<void> {
  await btn(p, 'Turn on the camera').waitFor();
  assert.equal(await btn(p, 'Turn on the camera').isDisabled(), true, 'no camera before consent');
  assert.equal(await eye(p, (e) => e.running), 0);
  await p.getByLabel('Your Presage key').fill('not-a-real-key-000000');
  await p.getByLabel('I am 18 or over.').check();
  assert.equal(await btn(p, 'Turn on the camera').isDisabled(), true, 'both boxes are needed');
  await p.getByLabel(/I agree to this use/).check();
  await btn(p, 'Turn on the camera').click();
  await btn(p, 'I am sitting comfortably').click();
}
async function calibrate(p: Page): Promise<void> {
  await p.getByText('Follow the light down').waitFor({ timeout: 12_000 });
  await eye(p, (e) => { e.gaze = 0.72; });
  await p.getByText('Close your eyes').waitFor({ timeout: 12_000 });
  await eye(p, (e) => { e.gaze = 0; });
  await p.getByText('Open your eyes').waitFor({ timeout: 12_000 });
  await eye(p, (e) => { e.gaze = 1; e.auto = 2200; });
}

test('live screens', { concurrency: 2 }, async (t) => {
  await Promise.all([
    t.test('consent, calibration, story, a dropout, audited replay', async () => {
      const p = await site.page({ live: true });
      await btn(p, 'Board the train').click();
      await board(p);
      await calibrate(p);
      await btn(p, 'Take your seat').click({ timeout: 20_000 });
      await p.getByText('Camera on').waitFor();
      await p.waitForTimeout(5000);
      await eye(p, (e) => { e.face = false; });
      await p.getByText('The witness has left the carriage').waitFor();
      await eye(p, (e) => { e.face = true; });
      await p.locator('.blind:not(.down)').waitFor({ state: 'attached' });
      await btn(p, 'Give your statement').waitFor({ timeout: 60_000 });
      await becomes(p, 'window.eye.running === 0', 3000); // camera off as soon as the story ends
      await btn(p, 'Give your statement').click();
      for (let i = 1; i <= 8; i++) { await p.getByText(`Question ${i} of 8`).waitFor(); await btn(p, 'I didn’t see').click(); }
      await p.getByText('Each dot is one reading of your eyes').waitFor();
      await btn(p, 'Skip to the statement').click();
      const { path, session } = await savedSession(p);
      assert.equal(session.sourceKind, 'live');
      assert.ok(session.pauses.length >= 1, 'the dropout is in the log');
      const beats = session.blinks.filter((b: { beat: number | null }) => b.beat !== null);
      assert.equal(beats.length, 14);
      const covered = beats.filter((b: { audit: string }) => b.audit === 'HIDDEN' || b.audit === 'EDGE').length;
      assert.ok(covered >= 12, `${covered} of 14 covered at 45 ms latency`);
      assert.ok(!JSON.stringify(session).includes('not-a-real-key'), 'the key is never in the file');
      await btn(p, 'Delete now').click();
      assert.equal(await p.evaluate('window.app.session'), null);
      // The saved blinks can stand in for a witness, and are labelled as a recording.
      await btn(p, 'Back to the title').click();
      await p.getByLabel('Saved session file').setInputFiles(path);
      await btn(p, 'Watch the carriage with these blinks').click();
      await btn(p, 'Take your seat').click();
      await p.getByText('Recorded witness. Not a live camera.').waitFor();
      await becomes(p, 'window.app.watcher.engine.blinks.length >= 2', 30_000);
      assert.deepEqual(p.problems, []);
    }),
    t.test('a camera failure in the middle says so and offers a way on', async () => {
      const p = await site.page({ live: true });
      await btn(p, 'Board the train').click();
      await board(p);
      await p.getByText('Look at the lamp.').waitFor();
      await eye(p, (e) => e.fail());
      await p.getByRole('heading', { name: 'The camera stopped' }).waitFor();
      await becomes(p, 'window.eye.running === 0');
      await btn(p, 'Play without a camera').click();
      await btn(p, 'Take your seat').click();
      await p.getByText('Simulated eyelid.').waitFor();
      assert.deepEqual(p.problems, []);
    }),
    t.test('a camera still shutting down does not come back on after the player leaves', async () => {
      const p = await site.page({ live: true });
      await btn(p, 'Board the train').click();
      await board(p);
      await p.getByText('Sit still for 25 seconds.').waitFor();
      await eye(p, (e) => { e.drain = 2000; });
      await p.keyboard.press('Escape');
      await btn(p, 'Start this part again').click();
      await btn(p, 'Stop the camera').click();
      await btn(p, 'Board the train').waitFor();
      await p.waitForTimeout(3000);
      assert.equal(await eye(p, (e) => e.running), 0);
      assert.equal(await p.evaluate('window.app.source'), null);
      assert.deepEqual(p.problems, []);
    }),
    t.test('the Eye Test after an opened live session still asks for consent', async () => {
      const p = await site.page({ live: true });
      await p.getByLabel('Saved session file').setInputFiles(storyFile('live'));
      await btn(p, 'See behind these eyelids').click();
      await btn(p, 'Skip to the statement').click();
      await btn(p, 'Try the Eye Test').click();
      await board(p); // checks that the camera is off until both boxes are ticked
      await becomes(p, 'window.eye.running === 1');
      assert.deepEqual(p.problems, []);
    }),
    t.test('leaving the seat check turns the camera off', async () => {
      const p = await site.page({ live: true });
      await btn(p, 'Board the train').click();
      await board(p);
      await p.keyboard.press('Escape');
      await btn(p, 'Turn off the camera and leave').click();
      await becomes(p, 'window.eye.running === 0');
      await btn(p, 'Board the train').waitFor();
      assert.deepEqual(p.problems, []);
    }),
    t.test('the bench counts blinks, refuses to look down, and reports', async () => {
      const p = await site.page({ live: true, hash: '#bench', viewport: { width: 1440, height: 860 } });
      await board(p);
      await calibrate(p);
      await p.getByRole('heading', { name: 'Timing gate' }).waitFor({ timeout: 20_000 });
      await eye(p, (e) => { e.auto = 900; });
      await btn(p, 'Blink normally, 40 times').click();
      await p.getByText(/of 40 \(needs 60%\)/).waitFor({ timeout: 55_000 });
      assert.match(await p.locator('.figures').innerText(), /Not yet\. Still needed/);
      await btn(p, 'Play the story').click();
      await btn(p, 'Take your seat').click();
      await p.getByText('Camera on').waitFor();
      await becomes(p, 'window.app.watcher.labels.size >= 2', 15_000);
      assert.equal(await eye(p, (e) => e.running), 1);
      assert.deepEqual(p.problems, []);
    }),
  ]);
});


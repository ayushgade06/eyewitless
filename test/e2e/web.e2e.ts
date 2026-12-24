import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { btn, open, savedSession, storyFile, until } from './browser.ts';

let site: Awaited<ReturnType<typeof open>>;
before(async () => { site = await open(); });
after(() => site.close());

const kase = JSON.parse(readFileSync('src/cases/ghats-mail/case.json', 'utf8'));

test('the web demo, from title to statement, with the keyboard alone', { concurrency: 2 }, async (t) => {
  await Promise.all([
    t.test('play, answer truthfully, replay, save, reopen', async () => {
      const p = await site.page();
      await btn(p, 'Board the train').waitFor();
      assert.equal(await p.evaluate(() => document.activeElement?.textContent), 'Board the train', 'the main action has focus');
      await p.keyboard.press('Enter');
      await btn(p, 'Take your seat').waitFor();
      await p.keyboard.press('Enter');
      await p.getByText('Simulated eyelid. No camera, no Presage signal.').waitFor();
      await until(p, 'Give your statement', () => p.keyboard.press('Space'));
      // A player who is still blinking must not skip the next screens.
      for (let i = 0; i < 3; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(200); }
      assert.equal(await btn(p, 'Give your statement').isVisible(), true);
      await p.keyboard.press('Tab');
      await p.keyboard.press('Enter');
      for (let i = 1; i <= 8; i++) {
        await p.getByText(`Question ${i} of 8`).waitFor();
        const q = await p.locator('legend h1').innerText();
        const { answer } = kase.questions.find((x: { text: string }) => x.text === q);
        await p.keyboard.press(String(answer + 1));
        await p.keyboard.press('Tab');
        await p.keyboard.press('Enter'); // the first stamp: I'd swear to it
      }
      for (let i = 0; i < 14; i++) { await p.getByText(`${i + 1} of 14`).waitFor(); await p.keyboard.press('ArrowRight'); }
      await btn(p, 'Read your statement').click();
      await p.getByText('8 of 8 sworn answers were true').waitFor();
      const { path, session } = await savedSession(p);
      assert.equal(session.sourceKind, 'simulated');
      assert.equal(session.sdkVersion, null);
      const committed = session.blinks.filter((b: { beat: number | null }) => b.beat !== null);
      assert.equal(committed.length, 14);
      assert.deepEqual([...new Set(committed.map((b: { audit: string }) => b.audit))], ['HIDDEN'], 'a drawn eyelid always hides the change');
      // Reopen the file in a fresh page: the replay needs nothing but the log.
      const q = await site.page();
      await q.getByLabel('Saved session file').setInputFiles(path);
      await btn(q, 'See behind these eyelids').click();
      await q.getByText('Raghu the steward served tea.').waitFor();
      await q.getByText('Simulated eyelid. No camera, no Presage signal.').waitFor();
      assert.equal(await btn(q, 'Watch the carriage with these blinks').count(), 0);
      assert.deepEqual([...p.problems, ...q.problems], []);
    }),
    t.test('a damaged file gets a plain answer', async () => {
      const p = await site.page();
      await btn(p, 'Board the train').waitFor();
      for (const text of ['not json', '{"schema":1}', '[]']) {
        await p.getByLabel('Saved session file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
        await p.locator('.problem:not(:empty)').waitFor();
      }
      assert.deepEqual(p.problems, []);
    }),
    t.test('touch, on a phone on its side, with reduced motion', async () => {
      const p = await site.page({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      await btn(p, 'Board the train').tap();
      await p.getByText('Tap the screen to blink.').waitFor();
      await btn(p, 'Take your seat').tap();
      await until(p, 'Give your statement', () => p.touchscreen.tap(370, 150));
      await btn(p, 'Give your statement').tap();
      for (let i = 1; i <= 8; i++) { await p.getByText(`Question ${i} of 8`).waitFor(); await btn(p, 'I didn’t see').tap(); }
      await btn(p, 'Show before').tap();
      await btn(p, 'Show after').waitFor();
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scrolling');
      assert.deepEqual(p.problems, []);
    }),
    t.test('pause menu holds the story, and leaving returns to the title', async () => {
      const p = await site.page();
      await btn(p, 'Board the train').click();
      await btn(p, 'Take your seat').click();
      await p.waitForTimeout(1300);
      const shot = () => p.locator('.theatre canvas').first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
      const first = await shot();
      await p.keyboard.press('Escape');
      await btn(p, 'Carry on').waitFor();
      for (let i = 0; i < 2; i++) { await p.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))); await p.waitForTimeout(800); }
      assert.equal(await shot(), first, 'nothing changes while paused');
      await btn(p, 'Carry on').click();
      let moved = false;
      for (let i = 0; i < 5 && !moved; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(800); moved = await shot() !== first; }
      assert.ok(moved, 'and it goes on afterwards');
      await p.keyboard.press('Escape');
      await btn(p, 'Leave the train').click();
      await btn(p, 'Board the train').waitFor();
      assert.deepEqual(p.problems, []);
    }),
    t.test('Eye Test: every change noticed, and a false alarm counted', async () => {
      const p = await site.page();
      // Another person's live session: their eyes must not be used to judge the key.
      await p.getByLabel('Saved session file').setInputFiles(storyFile('live'));
      await btn(p, 'See behind these eyelids').click();
      await p.getByText('Lights out').waitFor();
      await btn(p, 'Skip to the statement').click();
      await btn(p, 'Try the Eye Test').click();
      await btn(p, 'Open the cabinet').click();
      await p.waitForTimeout(400);
      await p.keyboard.press('Enter'); // nothing has changed yet
      // Report every change the moment the picture differs. The canvas is otherwise perfectly still.
      await p.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.theatre canvas')!;
        const g = Object.assign(document.createElement('canvas'), { width: 480, height: 270 }).getContext('2d', { willReadFrequently: true })!;
        let was: Uint8ClampedArray | null = null;
        setInterval(() => {
          g.drawImage(c, 0, 0, 480, 270);
          const is = g.getImageData(0, 0, 480, 270).data;
          if (was?.some((v, i) => Math.abs(v - is[i]) > 20)) dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
          was = is;
        }, 120);
      });
      await until(p, 'Done', () => p.keyboard.press('Space'), 1500, 60);
      const text = await p.locator('.note').innerText();
      assert.match(text, /You noticed 6 of 6\.[\s\S]*You noticed 6 of 6\./);
      assert.match(text, /reported one change that never happened/);
      assert.match(text, /simulated blinks/);
      await p.keyboard.press('Space');
      await p.waitForTimeout(300);
      await btn(p, 'Done').click();
      const { session } = await savedSession(p);
      assert.equal(session.sourceKind, 'live', 'the story is still there');
      assert.equal(session.calibration.openRef, 0.35);
      assert.equal(session.eyeTest.falseAlarms, 1);
      assert.equal(session.samples.length, 2, 'the test did not write into the story');
      assert.deepEqual(p.problems, []);
    }),
  ]);
});

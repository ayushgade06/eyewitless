import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanKey, mayOpen, mayUse } from '../src/main/security.ts';

const page = 'file:///D:/game/dist/app/index.html';
test('camera permission: video only, own page only', () => {
  assert.ok(mayUse('media', ['video'], page, page));
  assert.ok(mayUse('media', ['video'], `${page}#bench`, page));
  assert.ok(!mayUse('media', ['video', 'audio'], page, page));
  assert.ok(!mayUse('media', ['audio'], page, page));
  assert.ok(!mayUse('media', [], page, page));
  assert.ok(!mayUse('media', undefined, page, page));
  assert.ok(!mayUse('geolocation', ['video'], page, page));
  assert.ok(!mayUse('media', ['video'], 'https://example.com/', page));
  assert.ok(!mayUse('media', ['video'], 'file:///C:/other.html', page));
});
test('only two links may leave the app', () => {
  assert.ok(mayOpen('https://physiology.presagetech.com/'));
  assert.ok(!mayOpen('https://physiology.presagetech.com.evil.example/'));
  assert.ok(!mayOpen('file:///C:/Windows/System32/calc.exe'));
});
test('keys are trimmed and checked', () => {
  assert.equal(cleanKey('  abc '), 'abc');
  for (const bad of ['', '   ', 5, null, undefined, {}, 'a b', 'x'.repeat(600)]) assert.equal(cleanKey(bad), null);
});

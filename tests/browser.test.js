// Which browser, system and language layout the page thinks it sees. Run with `npm test`.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  describePlatform,
  detectBrowser,
  guessLayoutName,
  hasKeyboardLock,
  hasKeyboardMap,
  hasWebHid,
  isMac,
} from '../src/browser.js';

const real = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const pretend = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true });
afterEach(() => Object.defineProperty(globalThis, 'navigator', real));

const row = (letters) => new Map([...letters].map((to, i) => [`Key${'QWERTY'[i]}`, to]));

test('Chrome, and the browsers built like it, by their own name', () => {
  const brands = [{ brand: 'Not A;Brand', version: '8' }, { brand: 'Chromium', version: '150' }];
  pretend({ userAgentData: { brands: [...brands, { brand: 'Google Chrome', version: '150' }], platform: 'Windows' } });
  assert.equal(detectBrowser().name, 'Google Chrome');
  assert.ok(detectBrowser().isChrome);
  pretend({ userAgentData: { brands: [...brands, { brand: 'Microsoft Edge', version: '150' }], platform: 'Windows' } });
  assert.equal(detectBrowser().name, 'Microsoft Edge');
  assert.ok(!detectBrowser().isChrome && detectBrowser().isChromium);
});

test('Firefox and Safari by their user agent, and anything else is unknown', () => {
  pretend({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', platform: 'Linux' });
  assert.deepEqual([detectBrowser().name, detectBrowser().version], ['Firefox', '140']);
  pretend({ userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.2 Safari/605.1.15', platform: 'MacIntel' });
  assert.deepEqual([detectBrowser().name, detectBrowser().version], ['Safari', '18']);
  assert.ok(isMac());
  pretend({ userAgent: 'curl/8', platform: '' });
  assert.equal(detectBrowser().name, 'Unknown browser');
  assert.ok(!isMac());
});

test('what the browser can do is asked, not guessed', () => {
  pretend({});
  assert.deepEqual([hasKeyboardMap(), hasKeyboardLock(), hasWebHid()], [false, false, false]);
  pretend({ keyboard: { getLayoutMap() {}, lock() {} }, hid: {} });
  assert.deepEqual([hasKeyboardMap(), hasKeyboardLock(), hasWebHid()], [true, true, true]);
});

test('Windows 11 calls itself 13 or more', () => {
  assert.equal(describePlatform('Windows', '15.0.0'), 'Windows 11');
  assert.equal(describePlatform('Windows', '10.0.0'), 'Windows 10');
  assert.equal(describePlatform('macOS', '15.2'), 'macOS 15.2');
  assert.equal(describePlatform('Linux', ''), 'Linux');
  assert.equal(describePlatform(''), 'Unknown');
});

test('the language layout is known by its first row', () => {
  assert.equal(guessLayoutName(row('qwerty')), 'QWERTY');
  assert.equal(guessLayoutName(row('azerty')), 'AZERTY');
  assert.equal(guessLayoutName(row('qwertz').set('KeyZ', 'y')), 'QWERTZ');
  assert.equal(guessLayoutName(row("',.pyf")), 'Dvorak');
  assert.equal(guessLayoutName(row('qwfpgj')), 'Colemak');
  assert.equal(guessLayoutName(row('йцукен')), 'Non-Latin or custom layout');
  assert.equal(guessLayoutName(new Map()), null);
});

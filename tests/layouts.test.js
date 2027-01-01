// The keyboards on the screen: every layout has the right keys, once each, and none on top of another. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAYOUTS, UNTESTABLE, buildLayout, keyCount, legendFor } from '../src/layouts.js';

// Keys with the same name on the key as in the code. Any other key that shows its code has no legend.
const SAME_NAME = /^(Backspace|Tab|Enter|Home|End|Pause|Fn|F\d+)$/;

const every = LAYOUTS.flatMap(({ id }) => [false, true].map((iso) => ({ name: `${id} ${iso ? 'ISO' : 'ANSI'}`, id, iso })));

for (const { name, id, iso } of every) {
  test(`${name}: every key is there once and has a name`, () => {
    const { keys, codes } = buildLayout(id, iso);
    assert.equal(codes.size, keys.length, 'a key is there twice');
    for (const { code } of keys) {
      assert.ok(legendFor(code)[0] !== code || SAME_NAME.test(code), `${code} has no legend`);
    }
  });

  test(`${name}: no key lies on top of another, or outside the board`, () => {
    const { keys, width, height } = buildLayout(id, iso);
    // The ISO Enter is drawn as an L: its lower half is a quarter key narrower than its box.
    const boxes = keys.flatMap((k) =>
      k.shape === 'iso-enter' ? [{ ...k, h: 1 }, { ...k, x: k.x + 0.25, y: k.y + 1, w: k.w - 0.25, h: 1 }] : [k],
    );
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= width && a.y + a.h <= height, `${a.code} is outside`);
      for (const b of boxes.slice(i + 1)) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        assert.ok(apart || a.code === b.code, `${a.code} and ${b.code} overlap`);
      }
    }
  });

  test(`${name}: ISO has one key more than ANSI`, () => {
    assert.equal(keyCount(id, true), keyCount(id, false) + 1);
    assert.equal(buildLayout(id, iso).codes.has('IntlBackslash'), iso);
  });
}

test('the full-size and tenkeyless boards have as many keys as it says on the box', () => {
  assert.equal(keyCount('full', false), 104);
  assert.equal(keyCount('full', true), 105);
  assert.equal(keyCount('tkl', false), 87);
});

test('an unknown layout gives the first one, and an unknown key its code', () => {
  assert.equal(buildLayout('nothing like it', false).id, LAYOUTS[0].id);
  assert.deepEqual(legendFor('Lang1'), ['Lang1']);
});

test('a Mac has its own names for the modifier keys only', () => {
  assert.deepEqual(legendFor('MetaLeft', { mac: true }), ['⌘']);
  assert.deepEqual(legendFor('MetaLeft'), ['Win']);
  assert.deepEqual(legendFor('KeyA', { mac: true }), ['A']);
});

test('Fn never reaches the browser, so it is not asked for', () => {
  assert.ok(UNTESTABLE.has('Fn'));
});

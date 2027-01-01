// What the page reads from a keyboard over WebHID, tried with a made-up keyboard. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bytesToHex,
  flattenCollections,
  formatUptime,
  hex,
  isProtectedCollection,
  isViaCollection,
  physicalKey,
  probeVia,
  reportSummary,
  usageName,
  usagePageName,
  vendorName,
} from '../src/hid.js';

/** A keyboard that answers with what `reply` gives for each request. */
function keyboard(reply) {
  const device = new EventTarget();
  device.opened = false;
  device.open = async () => {
    device.opened = true;
  };
  device.sendReport = async (id, payload) => {
    assert.equal(id, 0);
    assert.equal(payload.length, 32, 'VIA wants 32 bytes');
    const event = new Event('inputreport');
    event.data = new DataView(Uint8Array.from(reply([...payload])).buffer);
    queueMicrotask(() => device.dispatchEvent(event));
  };
  return device;
}

test('Chrome keeps keystrokes, the mouse and security keys to itself; media keys and lights are open', () => {
  for (const c of [[0x01, 0x06], [0x01, 0x07], [0x01, 0x02], [0x01, 0x80], [0xf1d0, 0x01]]) {
    assert.ok(isProtectedCollection({ usagePage: c[0], usage: c[1] }), c.join());
  }
  for (const c of [[0x0c, 0x01], [0x59, 0x01], [0xff60, 0x61], [0x01, 0x05]]) {
    assert.ok(!isProtectedCollection({ usagePage: c[0], usage: c[1] }), c.join());
  }
});

test('usages and vendors have names, and unknown ones say so', () => {
  assert.equal(usagePageName(0x0c), 'Consumer');
  assert.equal(usagePageName(0xff31), 'Vendor-defined');
  assert.equal(usagePageName(0x77), 'Unknown page');
  assert.equal(usageName(0x01, 0x06), 'Keyboard');
  assert.equal(usageName(0x01, 0x99), 'Generic Desktop usage');
  assert.equal(usageName(0x0c, 0x01), 'Consumer Control (media keys)');
  assert.equal(usageName(0x59, 0x01), 'LampArray (RGB lighting)');
  assert.equal(usageName(0xff60, 0x61), 'QMK / VIA raw HID');
  assert.equal(usageName(0xff31, 0x01), 'Vendor-specific');
  assert.equal(usageName(0x08, 0x4b), 'Usage 0x4B');
  assert.ok(isViaCollection({ usagePage: 0xff60, usage: 0x61 }));
  assert.equal(vendorName(0x3434), 'Keychron');
  assert.equal(vendorName(0x0001), null);
});

test('collections inside collections are listed with how deep they are', () => {
  const inside = { usage: 2 };
  const outside = { usage: 1, children: [inside] };
  assert.deepEqual(flattenCollections([outside]), [
    { collection: outside, depth: 0 },
    { collection: inside, depth: 1 },
  ]);
  assert.deepEqual(flattenCollections(undefined), []);
});

test('the size of a report is rounded up to whole bytes', () => {
  const report = { reportId: 3, items: [{ reportSize: 1, reportCount: 8 }, { reportSize: 1, reportCount: 3 }] };
  assert.deepEqual(reportSummary([report, { reportId: 4 }]), [
    { reportId: 3, bytes: 2, items: 2 },
    { reportId: 4, bytes: 0, items: 0 },
  ]);
});

test('numbers are written the way the page shows them', () => {
  assert.equal(hex(0x46d), '0x046D');
  assert.equal(bytesToHex(new DataView(Uint8Array.from([9, 1, 0, 255]).buffer, 1)), '01 00 ff');
  assert.equal(physicalKey({ vendorId: 1, productId: 2, productName: '海' }), '1:2:海');
  assert.equal(formatUptime(42_000), '42 s');
  assert.equal(formatUptime(125_000), '2 min 5 s');
  assert.equal(formatUptime(3_720_000), '1 h 2 min');
});

test('a VIA keyboard tells its protocol, uptime, layout options and firmware', async () => {
  const values = { 1: [0, 0, 0x30, 0x39], 2: [0, 0, 0, 5], 4: [0xff, 0, 0, 1] };
  const device = keyboard(([command, value]) => (command === 1 ? [1, 0, 12] : [command, value, ...values[value]]));
  assert.deepEqual(await probeVia(device), {
    protocolVersion: 12,
    uptimeMs: 12345,
    layoutOptions: 5,
    firmwareVersion: 0xff000001,
  });
  assert.ok(device.opened);
});

test('a keyboard that knows VIA but not the extra questions still tells its protocol', async () => {
  const device = keyboard(([command]) => (command === 1 ? [1, 0, 9] : [0xff, 0]));
  assert.deepEqual(await probeVia(device), { protocolVersion: 9 });
});

test('a keyboard that does not speak VIA says so', async () => {
  await assert.rejects(probeVia(keyboard(() => [0xff, 0, 0])), /does not speak the VIA protocol/);
});

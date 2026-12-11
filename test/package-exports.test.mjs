import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { generateKeyPairSync } from 'node:crypto';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const cjs = require('@nextera.one/tps-standard');
const esm = await import('@nextera.one/tps-standard');

test('native CJS and ESM roots expose the same named API', () => {
  assert.deepEqual(Object.keys(esm).sort(), Object.keys(cjs).sort());
  assert.equal(typeof esm.TPS.fromDate, 'function');
  assert.equal(typeof esm.TPSUID7RB.decodeBinary, 'function');
});

test('calendar, indexed and millisecond behavior matches between actual root formats', () => {
  const calendars = ['greg', 'unix', 'tps', 'per', 'hij', 'jul', 'holo', 'chin'];
  const dates = ['1999-08-11T07:00:00.000Z', '2024-02-29T23:59:59.999Z', '2026-01-09T12:20:45.123Z'];
  for (const calendar of calendars) for (const text of dates) {
    assert.ok(cjs.TPS.getDriver(calendar)); assert.ok(esm.TPS.getDriver(calendar));
    const date = new Date(text);
    const expected = cjs.TPS.fromDate(date, calendar);
    const actual = esm.TPS.fromDate(date, calendar);
    assert.equal(actual, expected, `${calendar} ${text}`);
    assert.deepEqual(esm.TPS.parse(actual), cjs.TPS.parse(expected));
    assert.equal(esm.TPS.toDate(actual)?.getTime(), cjs.TPS.toDate(expected)?.getTime());
  }
  for (const text of ['T:tps.i0', 'T:tps.i0.5', 'T:tps.i1.000000011574074074']) {
    assert.equal(esm.TPS.expandIndexedTime(text), cjs.TPS.expandIndexedTime(text));
    assert.equal(esm.TPS.toDate(text)?.getTime(), cjs.TPS.toDate(text)?.getTime());
  }
  const native = esm.TPS.fromDate(new Date('1999-08-11T07:00:00.123Z'), 'tps');
  assert.equal(esm.TPS.toDate(native)?.toISOString(), '1999-08-11T07:00:00.123Z');
});

test('uncompressed CJS UID bytes can be decoded by the native ESM API', () => {
  const input = cjs.TPS.fromDate(new Date('2026-01-09T12:20:45.123Z'), 'tps');
  const bytes = cjs.TPSUID7RB.encodeBinary(input);
  assert.deepEqual(esm.TPSUID7RB.decodeBinary(bytes), cjs.TPSUID7RB.decodeBinary(bytes));
});

test('the emitted ESM subtree has an explicit module format', async () => {
  const data = JSON.parse(await readFile(new URL('../dist/esm/package.json', import.meta.url), 'utf8'));
  assert.equal(data.type, 'module');
});

test('Node CJS and native ESM share synchronous UID, compression and Ed25519 capabilities', () => {
  const data = new TextEncoder().encode('local package fixture');
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const point = cjs.TPS.fromDate(new Date('2026-01-09T12:20:45.123Z'), 'tps');
  for (const api of [cjs, esm]) {
    assert.equal(api.Env.isNode, true);
    // Node crypto retains its existing ability to produce more than a Web Crypto quota in one call.
    assert.equal(api.Env.randomBytes(65537).length, 65537);
    assert.deepEqual(api.Env.inflate(api.Env.deflate(data)), data);
    const signature = api.Env.signEd25519(data, privateKey);
    assert.equal(cjs.Env.verifyEd25519(data, signature, publicKey), true);
    assert.equal(esm.Env.verifyEd25519(data, signature, publicKey), true);
    assert.equal(api.Env.verifyEd25519(new Uint8Array([1]), signature, publicKey), false);
    const encoded = api.TPSUID7RB.encodeBinary(point, { compress: true });
    assert.equal(cjs.TPSUID7RB.decodeBinary(encoded).tps, point);
    assert.equal(esm.TPSUID7RB.decodeBinary(encoded).tps, point);
    const sealed = api.TPSUID7RB.seal(point, privateKey, { compress: true });
    assert.equal(cjs.TPSUID7RB.verifyAndDecode(sealed, publicKey).tps, point);
    assert.equal(esm.TPSUID7RB.verifyAndDecode(sealed, publicKey).tps, point);
  }
});

test('the browser bundle preserves late window.crypto and global Web Crypto fallbacks without Node imports', async () => {
  const bundle = await readFile(new URL('../dist/tps.min.js', import.meta.url), 'utf8');
  const window = {};
  const browser = vm.createContext({ window, TextEncoder, TextDecoder, require() { throw Error('Unexpected Node builtin'); } });
  vm.runInContext(bundle, browser);
  window.crypto = { getRandomValues(bytes) { bytes.fill(7); return bytes; } };
  assert.equal(browser.TPS.Env.isNode, false);
  assert.deepEqual(Array.from(browser.TPS.Env.randomBytes(4)), [7, 7, 7, 7]);
  assert.throws(() => browser.TPS.Env.deflate(new Uint8Array()), /not available/);
  const worker = vm.createContext({ crypto: { getRandomValues(bytes) { bytes.fill(9); return bytes; } }, TextEncoder, TextDecoder });
  vm.runInContext(bundle, worker);
  assert.deepEqual(Array.from(worker.TPS.Env.randomBytes(4)), [9, 9, 9, 9]);
});

test('older ESM Node environments retain calendars and report unavailable optional builtins', async () => {
  const source = (await readFile(new URL('../dist/esm/utils/env.js', import.meta.url), 'utf8')).replace('export const Env =', 'globalThis.env =');
  const context = vm.createContext({ process: { versions: { node: '18.0.0' } }, crypto: { getRandomValues(bytes) { bytes.fill(3); return bytes; } } });
  vm.runInContext(source, context);
  assert.deepEqual(Array.from(context.env.randomBytes(2)), [3, 3]);
  assert.throws(() => context.env.deflate(new Uint8Array()), /not available/);
  assert.throws(() => context.env.signEd25519(new Uint8Array(), null), /not available/);
});

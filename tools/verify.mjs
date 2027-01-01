import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCalculatorEngine } from './calculator-kit/runtime/engine.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

const calc = require(path.join(root, 'calc.js'));
const shell = require(path.join(root, 'calc-shell.js'));
const descriptor = require(path.join(root, 'calc-descriptor.js'));
const descriptorJson = JSON.parse(read('tools/calculator-kit/descriptor.json'));
const oracles = JSON.parse(read('tools/oracles/index.json'));
const { messages } = require(path.join(root, 'locales.js'));

test('R219 test scope is versioned, linked and confirmed', () => {
  const profile = JSON.parse(read('tools/test-profile.json'));
  assert.equal(profile.status, 'confirmed');
  assert.equal(profile.checkedVersion, 'v001');
  assert.ok(Array.isArray(profile.tasks) && profile.tasks.length >= 1);
});

test('HTML invariants, zero inline styles, mobile first-screen 3 metrics, manual copy box, and SHA-256 CSP offline bundle', () => {
  const html = read('index.html');
  assert.match(html, /<html\b[^>]*\blang="en"[^>]*\bdata-region="AU"/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.match(html, /<dialog\b[^>]*\bid="aboutDialog"[^>]*\baria-labelledby="aboutTitle"/);
  assert.match(html, /id="msNetYearVal"/);
  assert.match(html, /id="msNetMonthVal"/);
  assert.match(html, /id="msSuperVal"/);
  assert.match(html, /id="manualCopyBox"/);
  const offline = read('offline.html');
  assert.match(offline, /Content-Security-Policy/);
  assert.match(offline, /sha256-/);
  assert.deepStrictEqual(descriptor, descriptorJson);
});

test('Bilingual en + zh-TW dictionary completeness (including update & recovery keys)', () => {
  const enKeys = Object.keys(messages.en).sort();
  const zhKeys = Object.keys(messages['zh-TW']).sort();
  assert.deepStrictEqual(zhKeys, enKeys);
  for (const k of ['checking', 'latest', 'updated', 'updateFailed', 'conflictNotice', 'corruptNotice', 'clearFailedNotice', 'clearCorruptOnly', 'manualCopyLabel']) {
    assert.ok(messages.en[k] && messages['zh-TW'][k], `missing key ${k}`);
  }
});

test('All 34 independent-hand-calculation Oracles match BOTH computeAuPaygNet AND native descriptor engine', () => {
  const engine = createCalculatorEngine(descriptor);
  assert.ok(oracles.cases.length >= 32);
  for (const c of oracles.cases) {
    assert.equal(c.origin, 'independent-hand-calculation');
    const opt = { evaluationDate: c.evaluationDate };
    const a = calc.computeAuPaygNet(c.input, opt);
    assert.equal(a.ok, true, `calc.js failed on ${c.id}: ${a.reason}`);
    const bRes = engine.evaluate(c.input, opt);
    assert.ok(bRes && bRes.snapshot && bRes.snapshot.outputs, `descriptor engine failed on ${c.id}`);
    const b = bRes.snapshot.outputs;
    for (const [k, exp] of Object.entries(c.expected)) {
      assert.strictEqual(a[k], exp, `calc.js mismatch ${c.id}.${k}`);
      if (typeof exp === 'number') {
        assert.strictEqual(Number(b[k]), exp, `descriptor mismatch ${c.id}.${k}`);
      } else {
        assert.strictEqual(b[k], exp, `descriptor mismatch ${c.id}.${k}`);
      }
    }
  }
});

test('Dual-layer input validation rejects malformed dates, out-of-window dates, leading-dot decimals, excess precision, and out-of-range values in BOTH engines', () => {
  const engine = createCalculatorEngine(descriptor);
  const base = calc.createDefaultRuntimeState();

  assert.equal(calc.computeAuPaygNet(base, { evaluationDate: '2026-06-30' }).ok, false);
  assert.equal(calc.computeAuPaygNet(base, { evaluationDate: '2027-07-01' }).ok, false);
  assert.equal(engine.evaluate(base, { evaluationDate: '2027-07-01' }).actionsAllowed, false);
  for (const badDate of ['2026-02-30', '2026-04-31', 'not-a-date', '', 20261015]) {
    const r = calc.computeAuPaygNet(base, { evaluationDate: badDate });
    assert.equal(r.ok, false, `calc.js should reject evaluationDate=${badDate}`);
    assert.equal(r.reason, 'invalid-evaluation-date');
    assert.equal(r.errorField, 'evaluationDate');
    const nr = engine.evaluate(base, { evaluationDate: badDate });
    assert.equal(nr.actionsAllowed, false, `engine.mjs should reject evaluationDate=${badDate}`);
  }

  assert.equal(calc.computeAuPaygNet({ ...base, annualSalaryAud: '-0.01' }).ok, false);
  assert.equal(calc.computeAuPaygNet({ ...base, annualSalaryAud: '1000000.01' }).ok, false);
  assert.equal(calc.computeAuPaygNet({ ...base, annualSalaryAud: '100,000.00' }).ok, false);
  assert.equal(calc.computeAuPaygNet({ ...base, includesSuper: 'true' }).ok, false);
  for (const badAmt of ['.5', '.50', 12.345, 50000.123]) {
    assert.equal(calc.computeAuPaygNet({ ...base, annualSalaryAud: badAmt }).ok, false, `calc.js should reject annualSalaryAud=${badAmt}`);
    assert.equal(engine.evaluate({ ...base, annualSalaryAud: badAmt }, { evaluationDate: '2026-10-15' }).actionsAllowed, false, `engine.mjs should reject annualSalaryAud=${badAmt}`);
  }
  assert.equal(calc.evaluateRuntimeWithDrafts(base, { annualSalaryAud: 'abc' }).ok, false);
});

test('Locked calc-shell.js guards: pre-write isValidV2 blocks invalid state & clearAllAppStorage detects removal failure', () => {
  const mem = new Map();
  let failRemove = false;
  globalThis.localStorage = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: k => { if (failRemove) throw new Error('blocked'); mem.delete(k); }
  };
  const adapter = shell.createStorageAdapter(calc.STORAGE_KEYS, calc.stateSchema);
  adapter.bootFromStorage();
  const base = calc.createDefaultRuntimeState();
  assert.equal(adapter.writeStateV2(base, true), true);
  const savedBefore = mem.get(calc.STORAGE_KEYS.stateV2);
  assert.equal(adapter.writeStateV2({ ...base, annualSalaryAud: '9999999.00' }, false), false);
  assert.equal(mem.get(calc.STORAGE_KEYS.stateV2), savedBefore);
  failRemove = true;
  assert.equal(adapter.clearAllAppStorage(), false);
  assert.equal(adapter.getState().clearFailedError, true);
  assert.equal(adapter.getState().storageOptIn, true);
  failRemove = false;
  assert.equal(adapter.clearAllAppStorage(), true);
  assert.equal(adapter.getState().clearFailedError, false);
  assert.equal(adapter.getState().storageOptIn, false);
  assert.equal(mem.size, 0);
  delete globalThis.localStorage;
});

test('Privacy-clean share URL excludes all salary inputs, AUD formatters & directory names', () => {
  const httpsUrl = shell.getCleanShareUrl('au-payg-net', { protocol: 'https:', origin: 'https://peterkuo.github.io', pathname: '/au-payg-net/' });
  assert.equal(httpsUrl, 'https://peterkuo.github.io/au-payg-net/');
  assert.ok(!httpsUrl.includes('#') && !httpsUrl.includes('?'));
  const fileUrl = shell.getCleanShareUrl('au-payg-net', { protocol: 'file:', origin: 'null', pathname: '/C:/offline.html' });
  assert.equal(fileUrl, 'https://peterkuo.github.io/au-payg-net/');
  assert.equal(calc.formatAudCents(7748000), 'A$77,480.00');
  assert.equal(calc.formatAudCompact(7748000), 'A$77,480');
  assert.equal(calc.formatAudCompact(645667), 'A$6,456.67');
  assert.equal(calc.formatBpPercent(2252), '22.52%');
  const dirNames = JSON.parse(read('tools/directory-names.json'));
  assert.ok(dirNames.en && dirNames['zh-TW']);
});

test('Service Worker & site.js hardening invariants', () => {
  const sw = read('sw.js');
  assert.match(sw, /CACHE_PREFIX\s*=\s*'au-payg-net-'/);
  assert.match(sw, /'get-release'/);
  assert.doesNotMatch(sw, /prime-installed[\s\S]*?primeCache/);
  const site = read('site.js');
  assert.match(site, /get-release/);
  const dl = read('download.js');
  assert.match(dl, /'au-payg-net-' \+ RELEASE/);
});

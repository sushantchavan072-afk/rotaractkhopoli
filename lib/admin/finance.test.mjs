// Run: npm test. Checks the encryption of private records and the money rules applied before a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';

process.env.FINANCE_KEY = 'test-key-for-unit-tests';
const { encrypt, decrypt, cleanFinance, LockedError } = await import('./finance.js');
const { InvalidError } = await import('./validate.js');

test('records are written as v2 (scrypt) and read back', () => {
  const box = encrypt({ hello: 'club' });
  assert.equal(JSON.parse(box.toString()).v, 2);
  assert.deepEqual(decrypt(box.toString()), { hello: 'club' });
});

test('older v1 files (SHA-256 key) still open', () => {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', createHash('sha256').update('rck-finance:test-key-for-unit-tests').digest(), iv);
  const data = Buffer.concat([c.update(JSON.stringify({ old: true })), c.final()]);
  const v1 = JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') });
  assert.deepEqual(decrypt(v1), { old: true });
});

test('a changed key cannot open the records', () => {
  const box = encrypt({ secret: 1 }).toString();
  process.env.FINANCE_KEY = 'a-different-key-entirely';
  assert.throws(() => decrypt(box), LockedError);
  process.env.FINANCE_KEY = 'test-key-for-unit-tests';
});

const entry = { id: '20261128-abc', date: '2026-11-28', type: 'expense', amount: '450', category: 'Venue', description: 'Hall' };
const sheet = (patch) => ({ openingBalances: {}, entries: [entry], ...patch });

test('money rules: good sheet passes, bad amounts, fees and receipts are refused', () => {
  assert.equal(cleanFinance(sheet()).entries[0].amount, 450);
  assert.throws(() => cleanFinance(sheet({ entries: [{ ...entry, amount: '-5' }] })), InvalidError);
  assert.throws(() => cleanFinance(sheet({ entries: [{ ...entry, date: '2026-02-30' }] })), InvalidError);
  assert.throws(() => cleanFinance(sheet({ dues: { '2026–27': { fee: '1.500.00', paid: {} } } })), InvalidError);
  const claim = { id: 'r-1', date: '2026-11-20', person: 'Priya', amount: '300', description: 'Courier', status: 'pending' };
  assert.equal(cleanFinance(sheet({ claims: [{ ...claim, receipt: 'rc-abc123-ff00' }] })).claims[0].receipt, 'rc-abc123-ff00');
  assert.throws(() => cleanFinance(sheet({ claims: [{ ...claim, receipt: '../../secrets' }] })), InvalidError);
  assert.throws(() => cleanFinance(sheet({ claims: [{ ...claim, status: 'stolen' }] })), InvalidError);
});

test('claims from the public form: good ones pass, bad ones are refused, dates use India time', async () => {
  const { cleanClaim, todayInIndia } = await import('./claim-requests.js');
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString('base64');
  const good = { name: 'Asha Patil', phone: '+91 98765 43210', description: 'Banners', amount: '450.50', date: '2026-12-03', receipt: jpeg };
  const ok = cleanClaim(good, '2026-12-03');
  assert.equal(ok.phone, '9876543210');
  assert.equal(ok.amount, 450.5);
  for (const bad of [{ date: '2026-12-04' }, { amount: '0' }, { amount: '-5' }, { phone: '987654321' }, { receipt: Buffer.from('GIF89a').toString('base64') }, { date: '2026-02-30' }]) {
    assert.equal(cleanClaim({ ...good, ...bad }, '2026-12-03'), null, JSON.stringify(bad));
  }
  // 1 am in India on 4 December is still 3 December in UTC: India's date must be used.
  assert.equal(todayInIndia(Date.parse('2026-12-03T19:30:00Z')), '2026-12-04');
});

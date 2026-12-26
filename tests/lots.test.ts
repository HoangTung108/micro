import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseList, issue, daysLeft } from '../src/lots';

test('Vietnamese dictation creates distinct lots with quantities and places', () => {
  const rows = parseList('Thêm hai ký cà chua ngăn mát và 5 quả trứng ngăn mát,500g thịt ngăn đông.');
  assert.deepEqual(
    rows.map(({ name, amount, unit, place }) => [name, amount, unit, place]),
    [
      ['cà chua', '2', 'kg', 'Ngăn mát'],
      ['trứng', '5', 'quả', 'Ngăn mát'],
      ['thịt', '500', 'g', 'Ngăn đông'],
    ],
  );
  assert.equal(new Set(rows.map((row) => row.id)).size, 3);
});
test('decimal comma, suffixes and spoken quantities', () => {
  const rows = parseList('gạo 1,5 kg kho khô; nửa lít sữa ngăn mát\nhai trăm gam bơ ngăn mát');
  assert.deepEqual(
    rows.map((row) => row.amount),
    ['1,5', '0,5', '200'],
  );
  rows.forEach((row) => assert.equal(issue(row), undefined));
});
test('missing fields, invalid dates and nonpositive amounts block saving', () => {
  const [row] = parseList('2 kg gạo kho khô hạn 29/02/2028');
  assert.equal(row.expiry, '29/02/2028');
  assert.equal(issue(row), undefined);
  for (const changes of [
    { amount: '-1' },
    { amount: '0' },
    { unit: '' },
    { name: '' },
    { place: '' },
    { expiry: '29/02/2027' },
  ])
    assert.ok(issue({ ...row, ...changes }));
  assert.ok(issue(parseList('cà chua')[0]));
});
test('expiry counts calendar days across year boundary', () => {
  const now = new Date(2026, 11, 31, 23, 59);
  assert.equal(daysLeft('03/01/2027', now), 3);
  assert.equal(daysLeft('31/12/2026', now), 0);
  assert.equal(daysLeft('30/12/2026', now), -1);
  assert.equal(daysLeft('', now), null);
});

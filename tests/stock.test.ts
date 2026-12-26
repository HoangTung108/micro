import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balances, readHistory, preview, type Movement } from '../src/modules/stock/ledger';
import { parseProduct } from '../src/modules/intake/product';

const rice = { id: 'old', name: 'Gạo', unit: 'kg', amount: '2' };
const old = readHistory(JSON.stringify([rice]));
test('existing receipts and portion withdrawals share a balance', () => {
  const row = parseProduct('Xuất kho hai trăm gam gạo');
  const result = preview(balances(old), row, 'out', '3');
  assert.equal(result.amount, '600');
  assert.equal(result.remaining, '1400');
  const withdrawal: Movement = { ...row, id: '2', direction: 'out', portions: 3 };
  assert.equal(balances([withdrawal, ...old])[0].amount, '1,4');
  assert.equal(balances([{ ...withdrawal, portions: 10 }, ...old]).length, 0);
});
test('rejects overdrafts, mismatched units, zero and fractional counts', () => {
  const stock = balances(old);
  for (const [text, count] of [
    ['3 kg gạo', '1'],
    ['1 hộp gạo', '1'],
    ['1 kg gạo', '0'],
    ['1 kg gạo', '1,5'],
    ['500g gạo', '5'],
  ]) {
    assert.ok(preview(stock, parseProduct(text), 'out', count).error);
  }
  assert.throws(() => balances([{ ...old[0], direction: 'out' }]));
});
test('decimal additions and conversions are exact', () => {
  const stock = balances(readHistory(JSON.stringify([{ ...rice, amount: '0,1', unit: 'lít' }])));
  assert.equal(preview(stock, parseProduct('200 ml gạo'), 'in', '1').remaining, '300');
  assert.equal(preview(stock, parseProduct('0,2 lít gạo'), 'in', '1').remaining, '0,3');
  assert.equal(preview(stock, parseProduct('50 ml gạo'), 'out', '2').remaining, '0');
});

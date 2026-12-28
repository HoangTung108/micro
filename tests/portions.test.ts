import test from 'node:test';
import assert from 'node:assert/strict';
import { balances, readHistory, type Movement } from '../src/modules/stock/ledger';
import { day } from '../src/modules/reports/model';
import { dailyStock, closeDay, forecast, measure } from '../src/modules/stock/portions';

const at = day(Date.now());
const closing = { at, bowls: 50, profit: 250000 };
const history: Movement[] = [
  { id: '3', at, direction: 'out', name: 'Gạo', unit: 'g', amount: '500', portions: 2 },
  { id: '2', at, direction: 'in', name: 'Gạo', unit: 'kg', amount: '4', portions: 1 },
  { id: '1', at: at - 1, direction: 'in', name: 'Gạo', unit: 'kg', amount: '2', portions: 1 },
];
const [rice] = dailyStock(history, at);
const counts = { [rice.key]: '1000' };
test('close reconciles carried stock and recorded issues once', () => {
  assert.equal(measure(rice)?.used.toNumber(), 1000);
  const next = closeDay(history, closing, counts);
  assert.equal(next[0].amount, '4000');
  assert.equal(balances(readHistory(JSON.stringify(next)))[0].amount, '1');
  assert.deepEqual(closeDay(next, closing, counts), next);
  const f = forecast(next, [closing], at);
  assert.equal(f.target(250001), 51);
  const [plan] = f.plan(60);
  assert.equal(plan.rate.toNumber(), 100);
  assert.equal(plan.buy.toNumber(), 5000);
  assert.equal(f.plan(5)[0].buy.toNumber(), 0);
});
test('weighted rates include exhausted stock and skip unknown profit', () => {
  const next = closeDay(history, closing, { [rice.key]: '0' });
  const tomorrow = day(at, 1);
  const f = forecast(next, [closing, { at: tomorrow, bowls: 10 }], tomorrow);
  assert.equal(f.plan(1)[0].need.toNumber(), 100);
  assert.equal(f.target(10000), 2);
  assert.equal(forecast(next, [{ ...closing, profit: -100 }], at).target(10000), undefined);
});
test('reject invalid counts and overstock', () => {
  for (const value of ['-1', '5001', 'abc'])
    assert.throws(() => closeDay(history, closing, { [rice.key]: value }));
  for (const bowls of [0, 1.5, -1]) assert.throws(() => closeDay(history, { at, bowls }, counts));
});

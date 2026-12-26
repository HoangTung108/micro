import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balances, readHistory, type Movement } from '../src/modules/stock/ledger';
import { report, day, recommendations } from '../src/modules/reports/model';

const now = new Date(2026, 0, 1, 18).getTime();
function row(
  direction: Movement['direction'],
  amount: string,
  offset: number,
  extra: Partial<Movement> = {},
): Movement {
  const at = day(now, offset);
  return { id: String(at), direction, at, amount, unit: 'kg', name: 'Gạo', portions: 1, ...extra };
}
test('cash excludes unpriced receipts, outflow of goods and older records', () => {
  const history = [
    row('out', '1', 0),
    row('in', '2', -1, { paid: 40000 }),
    row('in', '1', -6),
    row('in', '2', -7, { paid: 80000 }),
  ];
  const data = report(
    history,
    [
      { kind: 'income', amount: 70000, note: 'Bán cơm', at: now, id: '1' },
      { kind: 'expense', amount: 5000, note: 'Điện', at: now, id: '2' },
    ],
    now,
    7,
  );
  assert.equal(data.income, 70000);
  assert.equal(data.expense, 45000);
  assert.equal(data.net, 25000);
  assert.equal(data.missing, 1);
  assert.equal(data.days[6].issues, 1);
  assert.equal(data.days[5].receipts, 1);
  assert.equal(data.days[6].entries.length, 2);
});
test('price and timestamps survive local reload including previous timestamp keys', () => {
  const m = row('in', '2', 0, { paid: 40000 });
  const [receipt, legacy] = readHistory(
    JSON.stringify([m, { ...m, id: now + '-1', at: undefined, paid: undefined }]),
  );
  assert.deepEqual(receipt, m);
  assert.equal(legacy.at, now);
  assert.equal(legacy.paid, undefined);
});
test('tomorrow subtracts remaining stock, accounts for portions and unit cost', () => {
  const history = [
    row('out', '300', 0, { portions: 3, unit: 'g' }),
    row('in', '1', -1, { paid: 30000 }),
  ];
  const [plan] = recommendations(history, balances(history), now);
  assert.equal(plan.days, 2);
  assert.equal(plan.demand, '0,45');
  assert.equal(plan.available, '0,1');
  assert.equal(plan.buy, '0,35');
  assert.equal(plan.budget, 10500);
});
test('14 day window includes zero days and retains fully depleted products', () => {
  const history = [
    row('out', '1', 0, { unit: 'hộp' }),
    row('out', '20', -14, { unit: 'hộp' }),
    row('in', '21', -40, { unit: 'hộp' }),
  ];
  const [plan] = recommendations(history, balances(history), now);
  assert.equal(plan.days, 14);
  assert.equal(plan.demand, '0,071');
  assert.equal(plan.buy, '1');
  assert.equal(plan.budget, undefined);
});
test('no purchase without demand or when existing stock covers tomorrow', () => {
  const history = [row('out', '1', 0), row('in', '5', 0), row('in', '2', 0, { name: 'Bột' })];
  const items = recommendations(history, balances(history), now);
  assert.ok(items.every((i) => !i.needed));
  assert.equal(items.find((i) => i.name === 'Bột')?.hasUsage, false);
  assert.deepEqual(recommendations([], [], now), []);
});

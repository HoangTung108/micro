import assert from 'node:assert/strict';
import { test } from 'node:test';
import { series } from '../src/modules/reports/series';
import { day } from '../src/modules/reports/model';
import type { Movement } from '../src/modules/stock/ledger';

const now = new Date(2026, 0, 2, 15, 40).getTime();
function row(at: number): Movement {
  return { at, id: String(at), name: 'Cà chua', amount: '5', unit: 'kg', portions: 2, direction: 'in' };
}
test('weekly columns include zero days and compare against the previous seven days', () => {
  const result = series(
    [-14, -7, -6, 0, 1].map((n) => row(day(now, n))),
    now,
    'week',
  );
  assert.equal(result.bins.length, 7);
  assert.equal(result.bins[0].rows.length, 1);
  assert.equal(result.bins[6].rows.length, 1);
  assert.equal(result.avg, 2 / 7);
  assert.equal(result.trend, 100);
  assert.equal(result.dates, '27/12/2025 – 2/1/2026');
});
test('calendar buckets use local boundaries and exclude future events', () => {
  const data = [row(now), row(now + 1), row(day(now, -2))];
  assert.equal(series(data, now, 'day').bins[15].rows.length, 1);
  assert.equal(series(data, now, 'month').bins.length, 30);
  for (const range of ['half', 'year'] as const) {
    const { bins, trend } = series(data, now, range);
    assert.equal(bins.length, range === 'half' ? 6 : 12);
    assert.equal(bins.at(-1)?.rows.length, 1);
    assert.equal(bins.at(-2)?.rows.length, 1);
    assert.equal(trend, null);
  }
});

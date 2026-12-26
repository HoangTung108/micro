import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reading, escalations } from '../server/src/model';

const now = 1000000;
function sample(value: number, at = now) {
  return {
    temperature: {
      at,
      value,
      min: 0,
      unit: '°C',
      bands: [
        { until: 10, level: 2 },
        { until: 50, level: 0 },
        { until: 70, level: 1 },
        { until: 100, level: 2 },
      ],
    },
  };
}
test('boundaries include the lower edge and the final maximum', () => {
  for (const [value, level] of [
    [0, 2],
    [10, 0],
    [50, 1],
    [70, 2],
    [100, 2],
  ])
    assert.equal(reading(sample(value), 'temperature', now)?.level, level);
});
test('invalid, missing or stale data has no level', () => {
  for (const raw of [
    null,
    {},
    sample(NaN),
    sample(20, now - 120001),
    sample(20, now + 9000),
    sample(-1),
  ])
    assert.equal(reading(raw, 'temperature', now), undefined);
  const invalid = sample(40);
  invalid.temperature.bands[2].until = 10;
  assert.equal(reading(invalid, 'temperature', now), undefined);
});
test('notify on escalation and suppress equal, older and falling readings', () => {
  const prev = sample(60, now - 10);
  assert.equal(escalations(prev, sample(70), now).length, 1);
  assert.equal(escalations(null, prev, now).length, 1);
  assert.equal(escalations(prev, sample(65), now).length, 0);
  assert.equal(escalations(prev, sample(40), now).length, 0);
  assert.equal(escalations(prev, sample(80, now - 20), now).length, 0);
});

import { highestLevel, levels } from '../server/src/model';
test('bell uses the highest live level and requires complete coverage for green', () => {
  const raw = {
    ...sample(20),
    humidity: { ...sample(20).temperature, unit: '%' },
    gas: { ...sample(20).temperature, unit: 'ppm' },
  };
  assert.equal(highestLevel(raw, now), 0);
  assert.equal(highestLevel(sample(20), now), null);
  assert.equal(highestLevel(sample(50), now), 1);
  assert.equal(highestLevel({ ...raw, ...sample(70) }, now), 2);
  assert.equal(highestLevel(raw, now + 120001), null);
  assert.deepEqual(levels, ['An toàn', 'Nguy hiểm', 'Cực kỳ nguy hiểm']);
});

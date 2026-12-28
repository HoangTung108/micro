import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, type WatchState } from '../server/src/watch';

const t0 = 1798468384464;
const frame = (at: number, temperatureC = 23.2, alarm = false, raw = 712) => ({
  timestamp: at,
  dht22: { valid: true, humidityPct: 62.2, temperatureC },
  mq6: { raw, alarm },
});
function run(steps: [number, ReturnType<typeof frame>][], state: WatchState | null = null) {
  const alerts = [];
  for (const [now, raw] of steps) {
    const result = advance(state, raw, now);
    if (!result) continue;
    state = result.state;
    if (result.alert) alerts.push(result.alert);
  }
  return { state, alerts };
}
const calm = Array.from({ length: 12 }, (_, i) => {
  const at = t0 + i * 5000;
  return [at, frame(at)] as [number, ReturnType<typeof frame>];
});
const now = t0 + 60000;

test('server learns silently, then pushes each level once', () => {
  const { state, alerts } = run(calm);
  assert.deepEqual(alerts, []);
  const danger = run(
    [
      [now, frame(now, 26)],
      [now + 5000, frame(now + 5000, 26)],
      [now + 10000, frame(now + 10000, 34)],
    ],
    state,
  );
  assert.deepEqual(
    danger.alerts.map((a) => a.level),
    [1, 2],
  );
});
test('gas alarm is pushed without a baseline', () => {
  const { alerts } = run([[now, frame(now, 23, true)]]);
  assert.equal(alerts[0].level, 1);
  assert.deepEqual(alerts[0].sensors, ['gas']);
});
test('a reading hovering at the limit repeats only after five minutes; other sensors still push', () => {
  const at = (s: number, ...rest: [number?, boolean?]) =>
    [now + s * 1000, frame(now + s * 1000, ...rest)] as [number, ReturnType<typeof frame>];
  const first = run([at(0, 23, true), at(5, 23, false), at(10, 23, true)]);
  assert.equal(first.alerts.length, 1);
  const later = run([at(15, 23, false), at(320, 23, true)], first.state);
  assert.equal(later.alerts.length, 1);
  const base = run(calm).state;
  assert.equal(run([at(0, 23.2, true), at(5, 26, true)], base).alerts.length, 2);
});
test('stale, repeated and malformed frames change nothing', () => {
  const { state } = run(calm);
  assert.equal(advance(state, frame(now - 130000), now), undefined);
  assert.equal(advance(state, calm[11][1], calm[11][0]), undefined);
  assert.equal(advance(state, null, now), undefined);
  assert.ok(!JSON.stringify(run([[now, { ...frame(now), dht22: {} } as never]]).state).includes('undefined'));
});

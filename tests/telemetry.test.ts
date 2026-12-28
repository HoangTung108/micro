import test from 'node:test';
import assert from 'node:assert/strict';
import { telemetry } from '../src/modules/alerts/telemetry';

const now = 1798468384464;
const frame = {
  timestamp: now,
  dht22: { valid: true, humidityPct: 62.2, temperatureC: 23.2 },
  mq6: { raw: 712, alarm: false, adcVolts: 0.573773, sensorVolts: 1.041291 },
};
test('ESP32 maps raw readings without assuming calibrated ppm or a safe environment', () => {
  assert.deepEqual(telemetry(frame, now), {
    at: now,
    fresh: true,
    temperature: 23.2,
    humidity: 62.2,
    gas: 712,
    alarm: false,
    adcVolts: 0.573773,
    sensorVolts: 1.041291,
    level: null,
  });
});
test('MQ-6 can alarm independently of invalid DHT22 and missing ADC', () => {
  const sample = { ...frame, dht22: { ...frame.dht22, valid: false }, mq6: { alarm: true } };
  const reading = telemetry(sample, now);
  assert.equal(reading.temperature, undefined);
  assert.equal(reading.humidity, undefined);
  assert.equal(reading.level, 1);
  assert.equal(telemetry(sample, now + 120001).level, null);
  assert.equal(telemetry(sample, now - 6000).level, null);
  assert.equal(telemetry(sample, now + 120001).alarm, true);
});
test('invalid individual fields are not coerced to readings', () => {
  const data = telemetry(
    {
      ...frame,
      dht22: { valid: true, temperatureC: 0, humidityPct: 101 },
      mq6: { alarm: 'false', raw: -1 },
    },
    now,
  );
  assert.equal(data.temperature, 0);
  assert.equal(data.humidity, undefined);
  assert.equal(data.gas, undefined);
  assert.equal(data.alarm, undefined);
  assert.equal(telemetry(null, now).fresh, false);
});

import { assess, remember, alertMessage, type History } from '../src/modules/alerts/telemetry';
test('adaptive levels use previous unique fresh samples and independent escalation', () => {
  let history: History = [];
  for (let i = 10; i > 0; i--) {
    const item = telemetry({ ...frame, timestamp: now - i * 1000 }, now);
    history = remember(remember(history, item), item);
  }
  assert.equal(history.length, 10);
  const normal = telemetry(frame, now);
  assert.equal(assess(normal, history.slice(1)).level, null);
  assert.equal(assess(normal, history).level, 0);
  const warm = telemetry({ ...frame, dht22: { ...frame.dht22, temperatureC: 26 } }, now);
  const yellow = assess(warm, history);
  assert.equal(yellow.level, 1);
  assert.deepEqual(alertMessage({}, yellow.risk, warm), {
    level: 1,
    sensors: ['temperature'],
    title: 'Nguy hiểm',
    body: 'Nhiệt độ 26 °C',
  });
  assert.equal(alertMessage(yellow.risk, yellow.risk, warm), undefined);
  const hot = telemetry(
    {
      ...frame,
      dht22: { valid: true, temperatureC: 32, humidityPct: 40 },
      mq6: { alarm: false, raw: 1000 },
    },
    now,
  );
  const red = assess(hot, history);
  assert.deepEqual(red.risk, { temperature: 2, humidity: 2, gas: 2 });
  assert.deepEqual(alertMessage(yellow.risk, red.risk, hot), {
    level: 2,
    sensors: ['temperature', 'humidity', 'gas'],
    title: 'Cực kỳ nguy hiểm',
    body: 'Nhiệt độ 32 °C · Độ ẩm 40 % · Khí gas 1000 ADC',
  });
  const mixed = alertMessage({}, { temperature: 1, humidity: 0, gas: 2 }, hot)!;
  assert.equal(mixed.level, 2);
  assert.match(mixed.body, /^Khí gas/);
  assert.equal(alertMessage(red.risk, yellow.risk, warm), undefined);
  assert.equal(alertMessage({}, red.risk, telemetry(frame, now + 120001)), undefined);
  assert.equal(assess({ ...normal, at: now + 1800001 }, history).level, null);
});
test('firmware alarm works without a baseline and ignores stale frames', () => {
  const alarm = telemetry({ ...frame, mq6: { alarm: true } }, now);
  assert.equal(assess(alarm, []).risk.gas, 1);
  assert.equal(assess({ ...alarm, fresh: false }, []).level, null);
  assert.equal(remember([], { ...alarm, fresh: false }).length, 0);
});

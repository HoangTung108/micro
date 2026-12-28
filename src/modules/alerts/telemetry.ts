export const deviceId = process.env.EXPO_PUBLIC_ESP32_DEVICE_ID?.trim() || '04830858b9f4';
import { sensors, names, type Sensor } from '../../../server/src/model';
function fields(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function numeric(value: unknown, min = -Infinity, max = Infinity) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

export function telemetry(value: unknown, now: number) {
  const data = fields(value);
  const dht = fields(data.dht22);
  const gas = fields(data.mq6);
  const at = numeric(data.timestamp, 1);
  const validTime = at !== undefined && Number.isSafeInteger(at) && at <= now + 5000;
  const fresh = validTime && now - at <= 120000;
  const raw = numeric(gas.raw, 0);
  const alarm = typeof gas.alarm === 'boolean' ? gas.alarm : undefined;
  return {
    at: validTime ? at : undefined,
    fresh,
    temperature: dht.valid === true ? numeric(dht.temperatureC) : undefined,
    humidity: dht.valid === true ? numeric(dht.humidityPct, 0, 100) : undefined,
    gas: Number.isSafeInteger(raw) ? raw : undefined,
    adcVolts: numeric(gas.adcVolts, 0),
    sensorVolts: numeric(gas.sensorVolts, 0),
    alarm,
    // No temperature or humidity thresholds are supplied by this firmware.
    level: fresh && alarm === true ? 1 : null,
  };
}

export const units = { temperature: '°C', humidity: '%', gas: 'ADC' };
const ranges = { temperature: [-40, 80], humidity: [0, 100], gas: [0, 4095] };
export type Level = 0 | 1 | 2 | null;
export type Risk = Record<Sensor, Level>;

export const labels = ['Trong mức thường gặp', 'Nguy hiểm', 'Cực kỳ nguy hiểm'];
type Frame = ReturnType<typeof telemetry>;
export type History = Frame[];
export function remember(history: History, frame: Frame) {
  if (!frame.fresh || !frame.at || history.some((h) => h.at! >= frame.at!)) return history;
  return [...history.filter((h) => h.at! > frame.at! - 1800000), frame].slice(-31);
}
function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}
export function assess(data: Frame, history: History) {
  function gauge(id: Sensor) {
    const value = data[id];
    const [min, max] = ranges[id];
    const samples = history
      .filter((h) => h.at! < data.at! && h.at! >= data.at! - 1800000 && !(id === 'gas' && h.alarm))
      .flatMap((h) => (h[id] === undefined ? [] : [h[id]]))
      .slice(-30);
    const center = samples.length ? median(samples) : 0;
    const scale = Math.max(
      (max - min) * 0.005,
      1.4826 * median(samples.length ? samples.map((n) => Math.abs(n - center)) : [0]),
    );
    const limits =
      samples.length >= 10 ? { center, warning: 3 * scale, critical: 6 * scale } : undefined;
    let level: Level = null;
    if (data.fresh && value !== undefined && limits) {
      const delta = id === 'gas' ? value - center : Math.abs(value - center);
      level = delta >= limits.critical ? 2 : delta >= limits.warning ? 1 : 0;
      if (id === 'gas' && level === 0 && data.alarm === undefined) level = null;
    }
    if (data.fresh && id === 'gas' && data.alarm && level !== 2) level = 1;
    return {
      min,
      max,
      count: samples.length,
      limits,
      level,
      ratio: value === undefined ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min))),
    };
  }
  const gauges = {
    temperature: gauge('temperature'),
    humidity: gauge('humidity'),
    gas: gauge('gas'),
  };
  const risk: Risk = {
    temperature: gauges.temperature.level,
    humidity: gauges.humidity.level,
    gas: gauges.gas.level,
  };
  const values = Object.values(risk);
  const level: Level = values.includes(2)
    ? 2
    : values.includes(1)
      ? 1
      : values.every((v) => v === 0)
        ? 0
        : null;
  return { gauges, risk, level };
}
export function alertMessage(
  previous: Partial<Risk>,
  next: Risk,
  data: ReturnType<typeof telemetry>,
) {
  if (!data.fresh) return;
  const ids = sensors.filter((id) => (next[id] ?? 0) > (previous[id] ?? 0));
  if (!ids.length) return;
  return {
    title: labels[Math.max(...ids.map((id) => next[id]!))] + ' · MicroKitchen',
    body: ids
      .map(
        (id) =>
          names[id] +
          (data[id] === undefined ? '' : ' ' + data[id] + ' ' + units[id]) +
          ' · ' +
          labels[next[id]!],
      )
      .join('\n'),
  };
}

export const sensors = ['temperature', 'humidity', 'gas'] as const;
export type Sensor = (typeof sensors)[number];
export const names = { temperature: 'Nhiệt độ', humidity: 'Độ ẩm', gas: 'Khí gas' };
// Cloud Functions must run in the same region as the Realtime Database.
export const region = 'asia-southeast1';
export function validDevice(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);
}
// Android notification channel for each level; level 0 is never pushed.
export const channels = [null, 'danger', 'critical'] as const;
export const levels = ['An toàn', 'Nguy hiểm', 'Cực kỳ nguy hiểm'] as const;
type Band = { until: number; level: 0 | 1 | 2 };
export type Reading = { value: number; unit: string; min: number; bands: Band[]; at: number };
export function reading(raw: unknown, id: Sensor, now: number) {
  if (!raw || typeof raw !== 'object') return;
  const { value, unit, min, bands, at } = (raw as Partial<Record<Sensor, Reading>>)[id] ?? {};
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    typeof min !== 'number' ||
    !Number.isFinite(min) ||
    typeof at !== 'number' ||
    !Number.isSafeInteger(at) ||
    now - at > 120000 ||
    at > now + 5000 ||
    typeof unit !== 'string' ||
    !unit.trim() ||
    unit.length > 16 ||
    !Array.isArray(bands) ||
    !bands.length ||
    bands.length > 12
  )
    return;
  if (id === 'humidity' && (unit !== '%' || value < 0 || value > 100)) return;
  if (id === 'temperature' && unit !== '°C') return;
  if (id === 'gas' && value < 0) return;
  let start = min;
  for (const band of bands) {
    if (!band || !Number.isFinite(band.until) || band.until <= start || ![0, 1, 2].includes(band.level))
      return;
    start = band.until;
  }
  const max = start;
  if (!Number.isFinite(max - min) || value < min || value > max) return;
  const level = (bands.find((b) => value < b.until) ?? bands[bands.length - 1]).level;
  return { value, unit, min, max, bands, level, at, ratio: (value - min) / (max - min) };
}
export function escalations(before: unknown, after: unknown, now: number) {
  return sensors.flatMap((id) => {
    const next = reading(after, id, now);
    if (!next || !next.level) return [];
    const prev = reading(before, id, now);
    if (prev && (prev.at >= next.at || prev.level >= next.level)) return [];
    return [{ id, ...next }];
  });
}

export function highestLevel(raw: unknown, now: number) {
  const values = sensors.map((id) => reading(raw, id, now)?.level);
  if (values.includes(2)) return 2;
  if (values.includes(1)) return 1;
  return values.every((value) => value === 0) ? 0 : null;
}

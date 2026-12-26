import type { Movement } from '../stock/ledger';
import { day, dateLabel } from './model';

export const ranges = [
  ['day', 'Ngày'],
  ['week', 'Tuần'],
  ['month', 'Tháng'],
  ['half', '6 tháng'],
  ['year', 'Năm'],
] as const;
export type Range = (typeof ranges)[number][0];
const weekdays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const hour = 3600000;
function boundaries(now: number, range: Range, previous: boolean) {
  const today = new Date(now);
  if (range === 'day') {
    const start = day(now, previous ? -1 : 0);
    const end = day(now, previous ? 0 : 1);
    const hours = Array.from({ length: Math.ceil((end - start) / hour) }, (_, i) => start + i * hour);
    return [...hours, end];
  }
  if (range === 'week' || range === 'month') {
    const count = range === 'week' ? 7 : 30;
    return Array.from({ length: count + 1 }, (_, i) => day(now, 1 + i - count * (previous ? 2 : 1)));
  }
  const count = range === 'half' ? 6 : 12;
  return Array.from({ length: count + 1 }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth() + 1 + i - count * (previous ? 2 : 1), 1).getTime(),
  );
}

function label(at: number, range: Range, index: number) {
  const date = new Date(at);
  switch (range) {
    case 'day':
      return index % 6 === 0 ? date.getHours() + 'h' : '';
    case 'week':
      return weekdays[date.getDay()];
    case 'month':
      return index % 7 === 0 ? String(date.getDate()) : '';
    case 'half':
      return 'T' + (date.getMonth() + 1);
    case 'year':
      return index % 2 === 0 ? 'T' + (date.getMonth() + 1) : '';
  }
}

export function periodLabel(at: number, range: Range) {
  const date = new Date(at);
  if (range === 'year' || range === 'half')
    return 'Tháng ' + (date.getMonth() + 1) + '/' + date.getFullYear();
  if (range === 'day') return date.getHours() + 'h · ' + dateLabel(at);
  return dateLabel(at) + '/' + date.getFullYear();
}

export function series(history: Movement[], now: number, range: Range) {
  const edges = boundaries(now, range, false);
  const prior = boundaries(now, range, true)[0];
  const bins = edges
    .slice(0, -1)
    .map((at, i) => ({ at, end: edges[i + 1], label: label(at, range, i), rows: [] as Movement[] }));
  let previous = 0;
  const rows: Movement[] = [];
  for (const row of history) {
    const at = row.at;
    if (at === undefined || at > now || at < prior) continue;
    if (at < edges[0]) {
      previous++;
      continue;
    }
    const bin = bins.find((b) => at >= b.at && at < b.end);
    if (bin) {
      bin.rows.push(row);
      rows.push(row);
    }
  }
  const avg = range === 'day' ? rows.length : rows.length / bins.length;
  const peak = Math.max(1, ...bins.map((b) => b.rows.length));
  const step = 10 ** Math.floor(Math.log10(peak));
  const ceiling = Math.ceil(peak / (2 * step)) * 2 * step;
  const trend = previous ? Math.round(((rows.length - previous) * 100) / previous) : null;
  const end = periodLabel(now, 'week');
  const dates =
    range === 'day'
      ? end
      : dateLabel(edges[0]) +
        (new Date(edges[0]).getFullYear() !== new Date(now).getFullYear()
          ? '/' + new Date(edges[0]).getFullYear()
          : '') +
        ' – ' +
        end;
  return { bins, rows, avg, ceiling, dates, trend, previous };
}

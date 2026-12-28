import Decimal from 'decimal.js';
import { day } from '../reports/model';
import { stockKey, total, unitInfo, type Movement } from './ledger';

export type Closing = { at: number; bowls: number; profit?: number };
export const show = (n: Decimal) => n.toDecimalPlaces(3).toFixed().replace('.', ',');
const zero = new Decimal(0);

export function dailyStock(history: Movement[], at: number) {
  const start = day(at);
  const end = day(at, 1);
  const items = new Map<
    string,
    {
      key: string;
      name: string;
      unit: string;
      opening: Decimal;
      received: Decimal;
      issued: Decimal;
    }
  >();
  for (const m of history) {
    if (m.at !== undefined && m.at >= end) continue;
    const key = stockKey(m);
    const [unit, factor] = unitInfo(m.unit);
    const item = items.get(key) ?? {
      key,
      name: m.name,
      unit,
      opening: zero,
      received: zero,
      issued: zero,
    };
    const amount = total(m, m.portions).times(factor);
    if (m.at === undefined || m.at < start)
      item.opening = item.opening.plus(m.direction === 'in' ? amount : amount.neg());
    else if (m.direction === 'in') item.received = item.received.plus(amount);
    else item.issued = item.issued.plus(amount);
    items.set(key, item);
  }
  return [...items.values()]
    .map((item) => ({
      ...item,
      balance: item.opening.plus(item.received).minus(item.issued),
    }))
    .filter((item) => item.balance.gt(0) || item.issued.gt(0));
}

export function measure(item: ReturnType<typeof dailyStock>[number], input = '') {
  if (input && !/^\d{1,12}([.,]\d{1,6})?$/.test(input)) return;
  const left = input ? new Decimal(input.replace(',', '.')) : item.balance;
  if (left.gt(item.balance)) return;
  const extra = item.balance.minus(left);
  return { extra, used: item.issued.plus(extra) };
}

export function closeDay(history: Movement[], closing: Closing, counts: Record<string, string>) {
  const { at, bowls, profit } = closing;
  if (
    !Number.isSafeInteger(bowls) ||
    bowls <= 0 ||
    bowls > 999999 ||
    (profit !== undefined && !Number.isSafeInteger(profit))
  )
    throw Error('Kiểm tra số bát và lợi nhuận.');
  const next = [...history];
  let usedAny = false;
  for (const item of dailyStock(history, at)) {
    const result = measure(item, counts[item.key]);
    if (!result) throw Error('Kiểm tra tồn cuối của ' + item.name);
    if (result.used.gt(0)) usedAny = true;
    if (result.extra.gt(0))
      next.unshift({
        id: at + '-' + next.length,
        at,
        direction: 'out',
        portions: 1,
        name: item.name,
        unit: item.unit,
        amount: result.extra.toFixed().replace('.', ','),
      });
  }
  if (!usedAny) throw Error('Chưa có nguyên liệu được sử dụng.');
  return next;
}

export function forecast(history: Movement[], days: Closing[], now: number) {
  const closed = new Set(days.map((d) => d.at));
  const bowls = days.reduce((n, d) => n + d.bowls, 0);
  const paid = days.filter((d) => d.profit !== undefined);
  const profit = paid.reduce((n, d) => n.plus(d.profit!), zero);
  const paidBowls = paid.reduce((n, d) => n + d.bowls, 0);
  const items = dailyStock(history, now);
  const usage = new Map<string, Decimal>();
  for (const m of history) {
    if (m.direction !== 'out' || m.at === undefined || !closed.has(day(m.at))) continue;
    const key = stockKey(m);
    usage.set(key, (usage.get(key) ?? zero).plus(total(m, m.portions).times(unitInfo(m.unit)[1])));
  }
  // Include ingredients fully consumed on earlier days.
  const available = new Map(items.map((i) => [i.key, i.balance]));
  const names = new Map(history.map((m) => [stockKey(m), m]));
  return {
    bowls,
    margin: paidBowls ? profit.div(paidBowls) : undefined,
    target: (amount: number) =>
      profit.gt(0) ? new Decimal(amount).times(paidBowls).div(profit).ceil().toNumber() : undefined,
    plan: (count: number) =>
      [...usage].map(([key, used]) => {
        const m = names.get(key)!;
        const need = used.times(count).div(bowls);
        return {
          key,
          name: m.name,
          unit: unitInfo(m.unit)[0],
          rate: used.div(bowls),
          need,
          buy: Decimal.max(0, need.minus(available.get(key) ?? zero)),
        };
      }),
  };
}

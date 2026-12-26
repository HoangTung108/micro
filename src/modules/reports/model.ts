import Decimal from 'decimal.js';
import { stockKey, unitInfo, total, type Balance, type Movement } from '../stock/ledger';

export type Cash = { id: string; at: number; kind: 'income' | 'expense'; amount: number; note: string };
export const money = (amount: number) => amount.toLocaleString('vi-VN') + ' đ';
export const dateLabel = (at: number) => {
  const d = new Date(at);
  return d.getDate() + '/' + (d.getMonth() + 1);
};
export function day(at: number, offset = 0) {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset).getTime();
}
export function report(history: Movement[], manual: Cash[], now: number, span: number) {
  const days = Array.from({ length: span }, (_, i) => ({
    at: day(now, i - span + 1),
    income: 0,
    expense: 0,
    receipts: 0,
    issues: 0,
    missing: 0,
    entries: [] as Cash[],
  }));
  const byDay = new Map(days.map((d) => [d.at, d]));
  function post(c: Cash) {
    const target = byDay.get(day(c.at));
    if (!target) return;
    target[c.kind] += c.amount;
    target.entries.push(c);
  }
  manual.forEach(post);
  for (const m of history) {
    if (m.at === undefined) continue;
    const target = byDay.get(day(m.at));
    if (!target) continue;
    if (m.direction === 'out') {
      target.issues++;
      continue;
    }
    target.receipts++;
    if (m.paid === undefined) {
      target.missing++;
      continue;
    }
    post({
      at: m.at,
      kind: 'expense',
      id: 'stock-' + m.id,
      amount: m.paid,
      note: 'Nhập kho · ' + m.name,
    });
  }
  const income = days.reduce((n, d) => n + d.income, 0);
  const expense = days.reduce((n, d) => n + d.expense, 0);
  return {
    days,
    income,
    expense,
    net: income - expense,
    missing: days.reduce((n, d) => n + d.missing, 0),
  };
}
export type Daily = ReturnType<typeof report>['days'][number];

const display = (n: Decimal) => n.toDecimalPlaces(3).toFixed().replace('.', ',');
export function recommendations(history: Movement[], stock: Balance[], now: number) {
  const start = day(now, -13);
  const current = new Map(stock.map((b) => [b.key, b]));
  const items = new Map<
    string,
    { name: string; unit: string; first: number; used: Decimal; price?: Decimal }
  >();
  for (const movement of history) {
    if (movement.at === undefined || movement.at > now) continue;
    const key = stockKey(movement);
    const item = items.get(key) ?? {
      name: movement.name,
      unit: current.get(key)?.unit ?? movement.unit,
      first: movement.at,
      used: new Decimal(0),
    };
    item.first = Math.min(item.first, movement.at);
    const qty = total(movement, movement.portions)
      .times(unitInfo(movement.unit)[1])
      .div(unitInfo(item.unit)[1]);
    if (movement.direction === 'out' && movement.at >= start) item.used = item.used.plus(qty);
    if (movement.direction === 'in' && movement.paid !== undefined && item.price === undefined)
      item.price = new Decimal(movement.paid).div(qty);
    items.set(key, item);
  }
  return [...items]
    .map(([key, item]) => {
      let days = 1;
      while (days < 14 && day(now, -days) >= day(item.first)) days++;
      const available = new Decimal(current.get(key)?.amount.replace(',', '.') ?? 0);
      const demand = item.used.div(days);
      const shortfall = Decimal.max(0, demand.minus(available));
      const scale = unitInfo(item.unit)[1];
      const buy = shortfall.times(scale).ceil().div(scale);
      return {
        key,
        name: item.name,
        unit: item.unit,
        days,
        available: available.toFixed().replace('.', ','),
        demand: display(demand),
        buy: buy.toFixed().replace('.', ','),
        needed: buy.gt(0),
        hasUsage: item.used.gt(0),
        budget: item.price?.times(buy).round().toNumber(),
      };
    })
    .sort((a, b) => Number(b.needed) - Number(a.needed) || a.name.localeCompare(b.name, 'vi'));
}

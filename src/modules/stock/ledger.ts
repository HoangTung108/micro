import Decimal from 'decimal.js';
import { normalizeProduct, validateProduct, type Product } from '../intake/product';

export type Direction = 'in' | 'out';
export type Movement = Product & {
  id: string;
  at?: number;
  paid?: number;
  direction: Direction;
  portions: number;
};
export type Balance = Product & { key: string };
const conversions: Record<string, [string, number]> = {
  kg: ['g', 1000],
  lạng: ['g', 100],
  lít: ['ml', 1000],
};
const quantity = (value: string) => new Decimal(value.replace(',', '.'));
const format = (number: Decimal) => number.toFixed().replace('.', ',');
export function unitInfo(unit: string): [string, number] {
  return conversions[unit] ?? [unit, 1];
}
export function stockKey(row: Product) {
  return JSON.stringify([
    row.name.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' '),
    unitInfo(row.unit)[0],
  ]);
}
export function total(row: Product, portions: number) {
  return quantity(row.amount).times(portions);
}
export function balances(history: Movement[]): Balance[] {
  const stock = new Map<string, Balance>();
  for (const row of [...history].reverse()) {
    const key = stockKey(row);
    const item = stock.get(key) ?? { key, name: row.name, unit: row.unit, amount: '0' };
    const delta = total(row, row.portions).times(unitInfo(row.unit)[1]).div(unitInfo(item.unit)[1]);
    const remaining = quantity(item.amount).plus(row.direction === 'out' ? delta.negated() : delta);
    if (remaining.isNegative()) throw Error('Invalid stock history');
    if (remaining.isZero()) stock.delete(key);
    else stock.set(key, { ...item, amount: format(remaining) });
  }
  return [...stock.values()];
}

export function preview(stock: Balance[], row: Product, direction: Direction, count: string) {
  const problem = validateProduct(row);
  if (problem) return { error: problem } as const;
  if (!/^[1-9]\d{0,5}$/.test(count))
    return { error: 'Số phần phải là số nguyên từ 1 đến 999999.' } as const;
  const product = normalizeProduct(row);
  const portions = Number(count);
  const item = stock.find((entry) => entry.key === stockKey(product));
  const available = item
    ? quantity(item.amount).times(unitInfo(item.unit)[1]).div(unitInfo(product.unit)[1])
    : new Decimal(0);
  const amount = total(product, portions);
  if (direction === 'out' && available.lt(amount))
    return {
      error: 'Không đủ tồn kho. Hiện có ' + format(available) + ' ' + product.unit + '.',
    } as const;
  const remaining = direction === 'out' ? available.minus(amount) : available.plus(amount);
  return { product, portions, amount: format(amount), remaining: format(remaining) } as const;
}

export function readHistory(raw: string | null): Movement[] {
  const rows: unknown = JSON.parse(raw ?? '[]');
  if (!Array.isArray(rows)) throw Error('Invalid stock data');
  return rows.map((row) => {
    // Records written before stock withdrawals were introduced are single receipts.
    const direction = row.direction === undefined ? 'in' : row.direction;
    const portions = row.portions === undefined ? 1 : row.portions;
    if (
      typeof row.id !== 'string' ||
      typeof row.amount !== 'string' ||
      typeof row.name !== 'string' ||
      typeof row.unit !== 'string' ||
      validateProduct(row) ||
      !Number.isSafeInteger(portions) ||
      portions < 1 ||
      !['in', 'out'].includes(direction)
    )
      throw Error('Invalid stock record');
    const legacyTime = Number(row.id.match(/^([0-9]{13})(?:-|$)/)?.[1]);
    const at = row.at ?? (Number.isFinite(legacyTime) ? legacyTime : undefined);
    if (at !== undefined && (!Number.isSafeInteger(at) || !Number.isFinite(new Date(at).getTime())))
      throw Error('Invalid date');
    if (
      row.paid !== undefined &&
      (!Number.isSafeInteger(row.paid) || row.paid < 0 || direction !== 'in')
    )
      throw Error('Invalid payment');
    return { ...normalizeProduct(row), id: row.id, direction, portions, at, paid: row.paid };
  });
}

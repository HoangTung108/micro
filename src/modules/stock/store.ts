import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import type { Product } from '../intake/product';
import { balances, preview, readHistory, stockKey, type Direction, type Movement, type Balance } from './ledger';

const key = 'microkitchen.products.v1';
type Snapshot = { status: 'loading' | 'ready' | 'error'; stock: Balance[]; history: Movement[] };
let snapshot: Snapshot = { status: 'loading', stock: [], history: [] };
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}
let pending = Promise.resolve();
function enqueue<T>(work: () => Promise<T>) {
  const result = pending.then(work);
  pending = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
export function loadStock() {
  return enqueue(async () => {
    try {
      const history = readHistory(await AsyncStorage.getItem(key));
      publish({ status: 'ready', history, stock: balances(history) });
    } catch {
      publish({ ...snapshot, status: 'error' });
    }
  });
}
export function recordStock(row: Product, direction: Direction, count = '1', paid?: number) {
  return recordStockBatch([row], direction, count, paid).then(([movement]) => movement);
}

export function recordStockBatch(rows: Product[], direction: Direction, count = '1', paid?: number) {
  return enqueue(async () => {
    if (snapshot.status !== 'ready') throw Error('Kho chưa sẵn sàng.');
    if (!rows.length) throw Error('Chưa có nguyên liệu.');
    if (paid !== undefined && (rows.length !== 1 || direction !== 'in' || !Number.isSafeInteger(paid) || paid < 0))
      throw Error('Số tiền không hợp lệ.');
    const at = Date.now();
    const history = [...snapshot.history];
    let stock = snapshot.stock;
    const movements = rows.map((row, index) => {
      const result = preview(stock, row, direction, count);
      if ('error' in result) throw Error(`Mục ${index + 1}: ${result.error}`);
      const movement = {
        at,
        paid,
        ...result.product,
        id: at + '-' + history.length,
        direction,
        portions: result.portions,
      };
      history.unshift(movement);
      stock = balances(history);
      return movement;
    });
    await AsyncStorage.setItem(key, JSON.stringify(history));
    publish({ status: 'ready', history, stock });
    return movements;
  });
}
export function useStock() {
  const state = useSyncExternalStore(subscribe, () => snapshot);
  useEffect(() => {
    if (snapshot.status === 'loading') void loadStock();
  }, []);
  return state;
}

export function deleteStockItem(itemKey: string) {
  return enqueue(async () => {
    if (snapshot.status !== 'ready') throw Error('Kho chưa sẵn sàng.');
    const history = snapshot.history.filter((movement) => stockKey(movement) !== itemKey);
    if (history.length === snapshot.history.length) return;
    const stock = balances(history);
    await AsyncStorage.setItem(key, JSON.stringify(history));
    publish({ status: 'ready', history, stock });
  });
}

export function setReceiptPayment(id: string, paid: number | undefined) {
  return enqueue(async () => {
    if (
      snapshot.status !== 'ready' ||
      !snapshot.history.some((row) => row.id === id && row.direction === 'in')
    )
      throw Error('Không tìm thấy phiếu nhập.');
    if (paid !== undefined && (!Number.isSafeInteger(paid) || paid < 0))
      throw Error('Số tiền không hợp lệ.');
    const history = snapshot.history.map((row) =>
      row.id === id && row.direction === 'in' ? { ...row, paid } : row,
    );
    await AsyncStorage.setItem(key, JSON.stringify(history));
    publish({ ...snapshot, history });
  });
}

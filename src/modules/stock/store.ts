import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import type { Product } from '../intake/product';
import { balances, preview, readHistory, type Direction, type Movement, type Balance } from './ledger';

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
  return enqueue(async () => {
    if (snapshot.status !== 'ready') throw Error('Kho chưa sẵn sàng.');
    const result = preview(snapshot.stock, row, direction, count);
    if ('error' in result) throw Error(result.error);
    if (paid !== undefined && (direction !== 'in' || !Number.isSafeInteger(paid) || paid < 0))
      throw Error('Số tiền không hợp lệ.');
    const movement = {
      at: Date.now(),
      paid,
      ...result.product,
      id: Date.now() + '-' + snapshot.history.length,
      direction,
      portions: result.portions,
    };
    const history = [movement, ...snapshot.history];
    const stock = balances(history);
    await AsyncStorage.setItem(key, JSON.stringify(history));
    publish({ status: 'ready', history, stock });
    return movement;
  });
}
export function useStock() {
  const state = useSyncExternalStore(subscribe, () => snapshot);
  useEffect(() => {
    if (snapshot.status === 'loading') void loadStock();
  }, []);
  return state;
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

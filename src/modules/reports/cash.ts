import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Cash } from './model';
const key = 'microkitchen.cash.v1';
export async function loadCash(): Promise<Cash[]> {
  const items = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
  if (
    !Array.isArray(items) ||
    items.some(
      (c) =>
        !c ||
        typeof c.id !== 'string' ||
        !Number.isSafeInteger(c.at) ||
        !['income', 'expense'].includes(c.kind) ||
        typeof c.note !== 'string' ||
        !Number.isSafeInteger(c.amount) ||
        c.amount <= 0,
    )
  )
    throw new Error('Invalid cash records');
  return items;
}
export async function saveCash(items: Cash[]) {
  await AsyncStorage.setItem(key, JSON.stringify(items));
}

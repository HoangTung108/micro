import { getApps, initializeApp } from 'firebase/app';
import { type DocumentData, doc, getFirestore, onSnapshot } from 'firebase/firestore';

export const sections = [
  { key: 'inventory', title: 'Nguyên liệu', icon: 'basket-outline', unit: 'lô' },
  { key: 'storage', title: 'Bảo quản', icon: 'thermometer-outline', unit: 'mục' },
  { key: 'alerts', title: 'Cảnh báo', icon: 'notifications-outline', unit: 'cảnh báo' },
] as const;

export type Section = (typeof sections)[number];
type KitchenRow = { name: string; detail: string; value: string };
type KitchenData = Record<Section['key'], KitchenRow[]>;
export type KitchenState = { status: string; data?: KitchenData };

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

function valid(data: DocumentData | undefined): data is KitchenData {
  return sections.every(
    ({ key }) =>
      Array.isArray(data?.[key]) &&
      data[key].every((row) =>
        ['name', 'detail', 'value'].every((field) => typeof row?.[field] === 'string'),
      ),
  );
}

export function watchKitchen(update: (state: KitchenState) => void) {
  const settings = Object.values(config);
  if (!settings.some(Boolean)) {
    update({ status: 'Kho trên thiết bị' });
    return;
  }
  if (!settings.every(Boolean)) {
    update({ status: 'Thiếu cấu hình Firebase' });
    return;
  }
  const failed = () => update({ status: 'Không thể đọc dữ liệu Firestore' });
  try {
    const app = getApps().find((item) => item.name === '[DEFAULT]') ?? initializeApp(config);
    return onSnapshot(
      doc(getFirestore(app), 'demo', 'kitchen'),
      (snapshot) => {
        const data = snapshot.data();
        update(
          valid(data)
            ? { data, status: 'Kho trên thiết bị · Firestore chỉ đọc' }
            : { status: 'Dữ liệu thiếu hoặc sai định dạng' },
        );
      },
      failed,
    );
  } catch {
    failed();
  }
}

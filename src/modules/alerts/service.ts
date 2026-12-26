import { getApps, initializeApp } from 'firebase/app';
import { doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
const db = Object.values(config).every(Boolean)
  ? getFirestore(getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(config))
  : null;
export function watchSensors(update: (value: unknown, status: string) => void) {
  if (!db) {
    update(null, 'Chưa cấu hình Firebase');
    return;
  }
  return onSnapshot(
    doc(db, 'monitor', 'current'),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites)
        update(null, 'Đang chờ máy chủ');
      else update(snapshot.data(), snapshot.exists() ? 'Đã kết nối' : 'Chưa có dữ liệu');
    },
    () => update(null, 'Không đọc được dữ liệu máy chủ'),
  );
}

const notifications =
  Constants.executionEnvironment === 'storeClient'
    ? null
    : (require('expo-notifications') as typeof import('expo-notifications'));
notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
export function onAlertTap(open: () => void) {
  if (!notifications) return;
  const handle = (response: import('expo-notifications').NotificationResponse | null) => {
    if (response?.notification.request.content.data.screen === 'alerts') {
      notifications.clearLastNotificationResponse();
      open();
    }
  };
  handle(notifications.getLastNotificationResponse());
  const listener = notifications.addNotificationResponseReceivedListener(handle);
  return () => listener.remove();
}
export async function subscribe() {
  if (!db) return 'Chưa cấu hình Firebase';
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!notifications || !projectId) return 'Cần bản cài đặt riêng có cấu hình EAS.';
  if (Platform.OS === 'android')
    await notifications.setNotificationChannelAsync('kitchen', {
      name: 'Cảnh báo bếp',
      importance: notifications.AndroidImportance.HIGH,
    });
  if (!(await notifications.requestPermissionsAsync()).granted) return 'Chưa cấp quyền thông báo.';
  const token = await notifications.getExpoPushTokenAsync({ projectId });
  await setDoc(doc(db, 'kitchenPush', token.data), { enabled: true });
  return 'Đã đăng ký nhận thông báo';
}

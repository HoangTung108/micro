import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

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
const key = 'microkitchen.local-alerts.v1';
export async function enabled() {
  return (
    !!notifications &&
    (await AsyncStorage.getItem(key)) === 'on' &&
    (await notifications.getPermissionsAsync()).granted
  );
}
export async function subscribe(on: boolean) {
  if (!notifications) throw Error('Cần bản cài ứng dụng trên thiết bị.');
  if (on) {
    if (Platform.OS === 'android')
      await notifications.setNotificationChannelAsync('kitchen', {
        name: 'Cảnh báo bếp',
        importance: notifications.AndroidImportance.HIGH,
      });
    const permission = await notifications.requestPermissionsAsync();
    if (!permission.granted) {
      if (!permission.canAskAgain) await Linking.openSettings();
      throw Error('Hãy cấp quyền thông báo trong Cài đặt rồi bật lại.');
    }
  }
  await AsyncStorage.setItem(key, on ? 'on' : 'off');
}
export async function notify(message: { title: string; body: string }) {
  if (!notifications) return;
  await notifications.scheduleNotificationAsync({
    content: { ...message, sound: 'default', data: { screen: 'alerts' } },
    trigger: Platform.OS === 'android' ? { channelId: 'kitchen' } : null,
  });
}

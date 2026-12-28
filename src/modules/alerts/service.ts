import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { channels } from '../../../server/src/model';
import { labels } from './telemetry';
import { available, projectId, register } from './push';

const notifications =
  Constants.executionEnvironment === 'storeClient'
    ? null
    : (require('expo-notifications') as typeof import('expo-notifications'));
type Alert = { level: 1 | 2; title: string; body: string; sensors: string[] };
// While the app is open the phone and the server may both notice the same danger: show it once.
const shown: Record<string, { level: number; at: number }> = {};
function isNew(level: number, ids: string[]) {
  const now = Date.now();
  const known = (id: string) => shown[id]?.level >= level && now - shown[id].at < 60000;
  if (ids.length && ids.every(known)) return false;
  for (const id of ids) shown[id] = { level, at: now };
  return true;
}
notifications?.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const remote = !!request.trigger && 'type' in request.trigger && request.trigger.type === 'push';
    const { level, sensors } = request.content.data ?? {};
    const show = !remote || isNew(Number(level), Array.isArray(sensors) ? sensors : []);
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});
export function onAlertTap(open: () => void) {
  if (!notifications) return;
  const handle = (response: import('expo-notifications').NotificationResponse | null) => {
    if (response?.notification.request.content.data?.screen === 'alerts') {
      notifications.clearLastNotificationResponse();
      open();
    }
  };
  handle(notifications.getLastNotificationResponse());
  const listener = notifications.addNotificationResponseReceivedListener(handle);
  return () => listener.remove();
}
const key = 'microkitchen.local-alerts.v1';
const tokenKey = 'microkitchen.push-token.v1';
let connected = false;
const tints = ['#35C96F', '#FFB800', '#FF3B30'];

/** Alerts are on by default; only an explicit "off" is remembered. */
async function wanted() {
  return !!notifications && (await AsyncStorage.getItem(key)) !== 'off';
}
export async function enabled() {
  return (await wanted()) && (await notifications!.getPermissionsAsync()).granted;
}
async function prepareChannels() {
  if (!notifications || Platform.OS !== 'android') return;
  const { AndroidImportance, AndroidNotificationVisibility } = notifications;
  await notifications.deleteNotificationChannelAsync('kitchen'); // single channel of older versions
  await notifications.setNotificationChannelAsync(channels[1], {
    name: labels[1],
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250],
    lightColor: tints[1],
  });
  await notifications.setNotificationChannelAsync(channels[2], {
    name: labels[2],
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 600, 200, 600, 200, 600],
    lightColor: tints[2],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}
/** Runs when the app opens: asks for permission unless the user turned alerts off or blocked them. */
export async function start() {
  if (!(await wanted())) return false;
  await prepareChannels(); // Android 13+ needs a channel before it shows the prompt
  const permission = await notifications!.getPermissionsAsync();
  if (permission.granted) return true;
  return permission.canAskAgain && (await notifications!.requestPermissionsAsync()).granted;
}
/** Registers this phone for alerts sent by the server while the app is closed. */
export async function connect() {
  connected = false;
  if (!notifications || !available) return false;
  const { data } = await notifications.getExpoPushTokenAsync({ projectId });
  await AsyncStorage.setItem(tokenKey, data); // saved first, so turning alerts off always reaches the server
  await register(data, true);
  connected = true;
  return true;
}
async function disconnect() {
  const token = await AsyncStorage.getItem(tokenKey);
  if (!token || !available) return;
  try {
    await register(token, false);
  } catch {
    throw Error('Chưa tắt được. Kiểm tra mạng rồi thử lại.');
  }
  connected = false;
  await AsyncStorage.removeItem(tokenKey);
}
export async function subscribe(on: boolean) {
  if (!notifications) throw Error('Cần bản cài ứng dụng trên thiết bị.');
  if (on) {
    await prepareChannels();
    const permission = await notifications.requestPermissionsAsync();
    if (!permission.granted) {
      if (!permission.canAskAgain) await Linking.openSettings();
      throw Error('Hãy cấp quyền thông báo trong Cài đặt.');
    }
  } else await disconnect();
  await AsyncStorage.setItem(key, on ? 'on' : 'off');
}
export async function notify({ level, title, body, sensors }: Alert) {
  if (!notifications) return;
  // In the background the server's push takes over.
  if (connected && AppState.currentState !== 'active') return;
  if (!isNew(level, sensors)) return;
  const { AndroidNotificationPriority } = notifications;
  await notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
      color: tints[level],
      priority: level === 2 ? AndroidNotificationPriority.MAX : AndroidNotificationPriority.HIGH,
      interruptionLevel: level === 2 ? 'timeSensitive' : 'active',
      data: { screen: 'alerts', level, sensors },
    },
    trigger: Platform.OS === 'android' ? { channelId: channels[level] } : null,
  });
}

import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onValueWritten } from 'firebase-functions/v2/database';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { Expo } from 'expo-server-sdk';
import { channels, escalations, levels, names, region, validDevice } from './model';
import { advance, type WatchState } from './watch';

initializeApp();
const db = getFirestore();
const expo = new Expo();
const subscribers = db.collection('kitchenPush');

type Alert = { level: 1 | 2; title: string; body: string; sensors: string[] };
async function push({ level, title, body, sensors }: Alert, query: FirebaseFirestore.Query) {
  const found = await query.get();
  const messages = found.docs
    .filter((doc) => Expo.isExpoPushToken(doc.id))
    .map((doc) => ({
      to: doc.id,
      title,
      body,
      sound: 'default' as const,
      priority: 'high' as const,
      interruptionLevel: level === 2 ? ('time-sensitive' as const) : ('active' as const),
      channelId: channels[level],
      ttl: 120,
      data: { screen: 'alerts', level, sensors },
    }));
  for (const batch of expo.chunkPushNotifications(messages)) {
    const tickets = await expo.sendPushNotificationsAsync(batch);
    for (const [i, ticket] of tickets.entries()) {
      if (ticket.status !== 'error') continue;
      console.error('Push failed', ticket.details?.error);
      if (ticket.details?.error === 'DeviceNotRegistered')
        await subscribers.doc(batch[i].to as string).delete();
    }
  }
}

/** Every reading the ESP32 writes is assessed here, so alerts arrive while the app is closed. */
export const watchTelemetry = onValueWritten(
  { ref: '/devices/{deviceId}/telemetry/latest', region, maxInstances: 5 },
  async (event) => {
    const { deviceId } = event.params;
    const raw = event.data.after.val();
    if (!raw || !validDevice(deviceId)) return;
    const store = getDatabase().ref('alertState/' + deviceId);
    const now = Date.now();
    let alert: Alert | undefined;
    const { committed } = await store.transaction((state: WatchState | null) => {
      const result = advance(state, raw, now);
      alert = result?.alert;
      // An older frame leaves the state as it is. Returning null keeps the server check on a cold cache.
      return result ? result.state : state;
    });
    if (!committed || !alert) return;
    try {
      await push(
        alert,
        subscribers.where('enabled', '==', true).where('deviceId', '==', deviceId),
      );
    } catch (error) {
      // Forget this alert so that the next reading tries again.
      await store.update({ risk: null, sent: null });
      throw error;
    }
  },
);

export const registerPush = onCall({ region, maxInstances: 5 }, async ({ data }) => {
  const { token, deviceId, enabled } = (data ?? {}) as Record<string, unknown>;
  if (!Expo.isExpoPushToken(token) || !validDevice(deviceId) || typeof enabled !== 'boolean')
    throw new HttpsError('invalid-argument', 'Invalid push registration.');
  if (enabled)
    await subscribers
      .doc(token)
      .set({ enabled, deviceId, updatedAt: FieldValue.serverTimestamp() });
  else await subscribers.doc(token).delete();
  return { enabled };
});

export const pushKitchenAlerts = onDocumentWritten('monitor/current', async (event) => {
  const change = event.data;
  if (!change?.after.exists) return;
  const alerts = escalations(change.before.data(), change.after.data(), Date.now());
  if (!alerts.length) return;
  alerts.sort((a, b) => b.level - a.level);
  const level = alerts[0].level as 1 | 2;
  await push(
    {
      level,
      title: levels[level],
      body: alerts.map((a) => names[a.id] + ' ' + a.value + ' ' + a.unit).join(' · '),
      sensors: alerts.map((a) => a.id),
    },
    subscribers.where('enabled', '==', true),
  );
});

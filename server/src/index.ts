import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { Expo } from 'expo-server-sdk';
import { escalations, levels, names } from './model';

initializeApp();
const db = getFirestore();
const expo = new Expo();
export const pushKitchenAlerts = onDocumentWritten('monitor/current', async (event) => {
  const change = event.data;
  if (!change?.after.exists) return;
  const alerts = escalations(change.before.data(), change.after.data(), Date.now());
  if (!alerts.length) return;
  const subscribers = await db.collection('kitchenPush').where('enabled', '==', true).get();
  const tokens = subscribers.docs.map((doc) => doc.id).filter((token) => Expo.isExpoPushToken(token));
  const title = levels[Math.max(...alerts.map((a) => a.level))] + ' · MicroKitchen';
  const body = alerts
    .map((a) => names[a.id] + ': ' + a.value + ' ' + a.unit + ' (' + levels[a.level] + ')')
    .join(' · ');
  const messages = tokens.map((to) => ({
    to,
    title,
    body,
    sound: 'default' as const,
    priority: 'high' as const,
    channelId: 'kitchen',
    ttl: 120,
    data: { screen: 'alerts' },
  }));
  for (const batch of expo.chunkPushNotifications(messages)) {
    const tickets = await expo.sendPushNotificationsAsync(batch);
    for (const ticket of tickets)
      if (ticket.status === 'error') console.error('Push failed', ticket.details?.error);
  }
});

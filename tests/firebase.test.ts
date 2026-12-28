import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp } from 'firebase/app';
import { ref } from 'firebase/database';
import { startAnalytics } from '../src/firebase/analytics';

test('shared Firebase clients use the configured app without loading browser analytics on native', async () => {
  Object.assign(process.env, {
    EXPO_PUBLIC_FIREBASE_API_KEY: 'test-key',
    EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:test',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-kitchen',
    EXPO_PUBLIC_FIREBASE_DATABASE_URL:
      'https://demo-kitchen-default-rtdb.asia-southeast1.firebasedatabase.app',
    EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID: 'G-TEST',
  });
  const { db, firebaseApp, realtimeDatabase } = await import('../src/firebase/index');
  assert.ok(firebaseApp);
  try {
    assert.equal(db?.app, firebaseApp);
    const database = realtimeDatabase();
    assert.ok(database);
    assert.equal(database.app, firebaseApp);
    assert.equal(ref(database).toString(), process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL + '/');
    assert.equal(await startAnalytics(), null);
  } finally {
    await deleteApp(firebaseApp);
  }
});

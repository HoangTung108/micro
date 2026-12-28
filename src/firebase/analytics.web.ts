import { firebaseApp } from './index';

export async function startAnalytics() {
  if (!firebaseApp?.options.measurementId || typeof window === 'undefined') return null;
  const { getAnalytics, isSupported } = await import('firebase/analytics');
  return (await isSupported()) ? getAnalytics(firebaseApp) : null;
}

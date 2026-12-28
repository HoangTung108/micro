import Constants from 'expo-constants';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { firebaseApp } from '../../firebase';
import { region } from '../../../server/src/model';
import { deviceId } from './telemetry';

/** Remote push needs Firebase and an EAS project ("npx eas init"); without them alerts stay local. */
export const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
export const available = !!firebaseApp && !!projectId;

export async function register(token: string, enabled: boolean) {
  const call = httpsCallable(getFunctions(firebaseApp!, region), 'registerPush', { timeout: 15000 });
  await call({ token, deviceId, enabled });
}

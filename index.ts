import { registerRootComponent } from 'expo';
import { startAnalytics } from './src/firebase/analytics';
import App from './App';

registerRootComponent(App);

void startAnalytics().catch(() => console.warn('Firebase Analytics không khả dụng.'));

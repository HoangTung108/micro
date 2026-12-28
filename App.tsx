import { BluetoothProvider } from './src/modules/bluetooth/Bluetooth';
import { useEffect, useState } from 'react';
import { Animated, BackHandler, Easing, StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GlassTabs, type Tab } from './src/navigation/GlassTabs';
import { Overview } from './src/modules/overview/Overview';
import { Catalog } from './src/modules/catalog/Catalog';
import type { Feature } from './src/modules/catalog/features';
import { Reports } from './src/modules/reports/Reports';
import { StockScreen } from './src/modules/stock';
import { FeatureScreen } from './src/modules/feature/FeatureScreen';
import { useTheme } from './src/ui/theme';
import { useReducedMotion } from './src/ui/useReducedMotion';

import { useMonitor } from './src/modules/alerts/useMonitor';
import { Alerts } from './src/modules/alerts/Alerts';
import { onAlertTap } from './src/modules/alerts/service';

export default function App() {
  const { color, dark } = useTheme();
  const monitor = useMonitor();
  const [tab, setTab] = useState<Tab>('home');
  const [detail, open] = useState<Feature>();
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  function select(next: Tab) {
    if (next !== tab && !reducedMotion) opacity.setValue(0.65);
    open(undefined);
    setTab(next);
  }
  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return;
    }
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: 190,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [tab, opacity, reducedMotion]);
  useEffect(() => onAlertTap(() => open('alerts')), []);

  useEffect(() => {
    if (!detail) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      open(undefined);
      return true;
    });
    return () => sub.remove();
  }, [detail]);
  return (
    <SafeAreaProvider>
      <BluetoothProvider>
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      <View style={{ flex: 1, backgroundColor: color.background }}>
        <Animated.View style={{ flex: 1, opacity }}>
        {detail === 'alerts' ? (
          <Alerts monitor={monitor} back={() => open(undefined)} />
        ) : detail === 'accounts' || detail === 'shopping' || detail === 'statistics' ? (
          <Reports initial={detail} back={() => open(undefined)} />
        ) : detail === 'inventory' ||
          detail === 'portions' ||
          detail === 'usage' ||
          detail === 'intake' ? (
          <StockScreen id={detail} back={() => open(undefined)} />
        ) : detail ? (
          <FeatureScreen key={detail} id={detail} back={() => open(undefined)} />
        ) : tab === 'home' ? (
          <Overview label={monitor.summary} level={monitor.level} open={open} browse={() => select('catalog')} />
        ) : tab === 'catalog' ? (
          <Catalog open={open} />
        ) : tab === 'alerts' ? (
          <Alerts monitor={monitor} />
        ) : (
          <StockScreen id={tab === 'stock' ? 'inventory' : 'portions'} />
        )}
        </Animated.View>
        <GlassTabs current={tab} select={select} reducedMotion={reducedMotion} />
      </View>
    </BluetoothProvider>
    </SafeAreaProvider>
  );
}

import { useEffect, useState } from 'react';
import { BackHandler, StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GlassTabs, type Tab } from './src/navigation/GlassTabs';
import { Overview } from './src/modules/overview/Overview';
import { Catalog } from './src/modules/catalog/Catalog';
import type { Feature } from './src/modules/catalog/features';
import { Reports } from './src/modules/reports/Reports';
import { StockScreen } from './src/modules/stock';
import { FeatureScreen } from './src/modules/feature/FeatureScreen';
import { useTheme } from './src/ui/theme';

import { useMonitor } from './src/modules/alerts/useMonitor';
import { Alerts } from './src/modules/alerts/Alerts';
import { onAlertTap } from './src/modules/alerts/service';

export default function App() {
  const { color, dark } = useTheme();
  const monitor = useMonitor();
  const [tab, setTab] = useState<Tab>('home');
  const [detail, open] = useState<Feature>();
  function select(next: Tab) {
    open(undefined);
    setTab(next);
  }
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
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      <View style={{ flex: 1, backgroundColor: color.background }}>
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
          <Overview level={monitor.level} open={open} browse={() => select('catalog')} />
        ) : tab === 'catalog' ? (
          <Catalog open={open} />
        ) : (
          <StockScreen id={tab === 'stock' ? 'inventory' : 'portions'} />
        )}
        <GlassTabs current={tab} select={select} />
      </View>
    </SafeAreaProvider>
  );
}

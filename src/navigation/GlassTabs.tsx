import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../ui/theme';

const nativeGlass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
const tabs = [
  { key: 'home', label: 'Tổng quan', icon: 'home' },
  { key: 'stock', label: 'Nguyên liệu', icon: 'basket' },
  { key: 'portions', label: 'Định lượng', icon: 'scale' },
  { key: 'alerts', label: 'Cảnh báo', icon: 'notifications' },
  { key: 'catalog', label: 'Danh mục', icon: 'grid' },
] as const;
export type Tab = (typeof tabs)[number]['key'];

export function GlassTabs({ current, select, reducedMotion }: {
  current: Tab;
  select: (tab: Tab) => void;
  reducedMotion: boolean;
}) {
  const { color, dark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const index = tabs.findIndex((tab) => tab.key === current);
  const [position] = useState(() => new Animated.Value(index));
  const [width, setWidth] = useState(0);
  const tabWidth = Math.max(0, width - 2 * dockInset) / tabs.length;

  useEffect(() => {
    if (reducedMotion) {
      position.setValue(index);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: index,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [index, position, reducedMotion]);

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[s.dock, { borderColor: color.rim, bottom: Math.max(14, bottom) }]}
    >
      {nativeGlass ? (
        <GlassView colorScheme="auto" glassEffectStyle="clear" style={StyleSheet.absoluteFill} />
      ) : (
        <BlurView
          tint={dark ? 'dark' : 'light'}
          intensity={48}
          experimentalBlurMethod="dimezisBlurView"
          style={[StyleSheet.absoluteFill, { backgroundColor: color.glass }]}
        />
      )}
      <Animated.View
        pointerEvents="none"
        style={[
          s.indicator,
          {
            width: tabWidth,
            backgroundColor: color.active,
            transform: [{ translateX: Animated.multiply(position, tabWidth) }],
          },
        ]}
      />
      {tabs.map((tab) => {
        const active = tab.key === current;
        const tint = active ? color.blue : color.text;
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={tab.key}
            onPress={() => select(tab.key)}
            style={[s.tab, active && !tabWidth && { backgroundColor: color.active }]}
          >
            <Ionicons name={tab.icon} color={tint} size={22} />
            <Text maxFontSizeMultiplier={1.4} style={[s.label, { color: tint }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
const dockPadding = 4;
const dockBorder = 1;
const dockInset = dockPadding + dockBorder;
const s = StyleSheet.create({
  dock: {
    position: 'absolute',
    alignSelf: 'center',
    width: '94%',
    maxWidth: 390,
    minHeight: 64,
    borderRadius: 45,
    borderWidth: dockBorder,
    overflow: 'hidden',
    flexDirection: 'row',
    padding: dockPadding,
  },
  indicator: {
    position: 'absolute',
    left: dockPadding,
    top: dockPadding,
    bottom: dockPadding,
    borderRadius: 36,
  },
  tab: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: { fontSize: 10, fontWeight: '600', textAlign: 'center' },
});

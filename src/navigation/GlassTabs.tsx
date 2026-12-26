import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  { key: 'catalog', label: 'Danh mục', icon: 'grid' },
] as const;
export type Tab = (typeof tabs)[number]['key'];

export function GlassTabs({ current, select }: { current: Tab; select: (tab: Tab) => void }) {
  const { color, dark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={[s.dock, { borderColor: dark ? '#FFFFFF50' : '#00000020', bottom: Math.max(14, bottom) }]}
    >
      {nativeGlass ? (
        <GlassView colorScheme="auto" glassEffectStyle="clear" style={StyleSheet.absoluteFill} />
      ) : (
        <BlurView
          tint={dark ? 'dark' : 'light'}
          intensity={48}
          experimentalBlurMethod="dimezisBlurView"
          style={[StyleSheet.absoluteFill, { backgroundColor: dark ? '#34343A45' : '#FFFFFF75' }]}
        />
      )}
      {tabs.map((tab) => {
        const active = tab.key === current;
        const tint = active ? color.blue : color.text;
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={tab.key}
            onPress={() => select(tab.key)}
            style={[s.tab, active && { backgroundColor: dark ? '#00000045' : '#77AEFF30' }]}
          >
            <Ionicons name={tab.icon} color={tint} size={24} />
            <Text maxFontSizeMultiplier={1.4} style={[s.label, { color: tint }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({
  dock: {
    position: 'absolute',
    alignSelf: 'center',
    width: '94%',
    maxWidth: 390,
    minHeight: 64,
    borderRadius: 45,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
});
